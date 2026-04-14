const { validationResult } = require('express-validator');
const { User, AuthCode, Assessment, Question } = require('../models');
const { col, Op } = require('sequelize');
const { 
  calculateChildResult, 
  calculateTeenResult, 
  calculateParentResult,
  generateReport,
  formatResponse,
  signVisitorToken
} = require('../utils/helpers');

const versionNames = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' };

// 设备认证
exports.deviceAuth = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { visitorId } = req.body;
    const ip = req.ip;
    const userAgent = req.headers['user-agent'];

    let user = await User.findOne({ where: { visitorId } });
    const isNew = !user;

    if (isNew) {
      user = await User.create({
        visitorId,
        ip,
        userAgent,
        source: req.query.source || 'direct'
      });
    } else {
      await user.update({ lastActiveAt: new Date(), ip, userAgent });
    }

    res.json(formatResponse(0, 'success', {
      visitorToken: signVisitorToken(visitorId),
      isNew
    }));
  } catch (error) {
    console.error('Device auth error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取题目
exports.getQuestions = async (req, res) => {
  try {
    const { version } = req.params;
    const validVersions = ['child', 'teen', 'parent'];
    
    if (!validVersions.includes(version)) {
      return res.status(400).json(formatResponse(400, '无效的版本'));
    }

    const questions = await Question.findAll({
      where: { version },
      order: [['questionNo', 'ASC']],
      attributes: ['id', 'questionNo', 'content', 'options', 'illustration']
    });

    let instruction;
    if (version === 'child') {
      instruction = '欢迎，探险家！你将前往一座未知的岛屿。前方的道路由你的选择塑造。请凭第一感觉，从以下情境中选出你最自然的做法。记住，这关乎你的探险风格，没有对错之分。';
    } else if (version === 'teen') {
      instruction = '同学你好，我们即将开始一次特别的挑战。请想象你正在参与一个闯关游戏，请根据你的第一感觉，在以下情境中做出你的选择。你的选择没有对错之分，仅用于帮助我们为你安排更合适的挑战任务。';
    } else {
      instruction = '尊敬的家长，您好！为更好地帮助您的孩子激发学习动力，促进家校共育，我们诚挚地邀请您参与本次匿名调研。本问卷旨在了解家庭教育的普遍现状，所有问题无对错之分，您的坦诚回答将为我们的工作提供巨大价值。感谢您的支持！';
    }

    res.json(formatResponse(0, 'success', {
      version,
      instruction,
      questions
    }));
  } catch (error) {
    console.error('Get questions error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 提交测评
exports.submitAssessment = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { version, answers } = req.body;
    const visitorId = req.visitorId;
    const user = req.user;


    let result;
    if (version === 'child') {
      result = calculateChildResult(answers);
    } else if (version === 'teen') {
      result = calculateTeenResult(answers);
    } else if (version === 'parent') {
      result = calculateParentResult(answers);
    } else {
      return res.status(400).json(formatResponse(400, '无效的版本'));
    }

    const assessment = await Assessment.create({
      userId: user.id,
      version,
      answers,
      score: result.score,
      typeResult: result.type,
      reportContent: JSON.stringify(generateReport(version, result))
    });

    const portraits = {
      task_driven: '你是稳妥靠谱的路线执行者，是探险队里最能守住计划、保障安全的核心成员！',
      interest_driven: '你是充满好奇心的奇遇发现者，是探险队里总能找到新鲜事、带来惊喜的快乐源泉！',
      value_driven: '你是善于钻研的岛屿研究者，是探险队里能解开谜题、发现规律的智慧核心！',
      supervisor: '您是严于律己也严于要求孩子的监工型家长，关注结果和效率，善于设定规则和目标。',
      emotional: '您是对孩子充满期望和付出的悲情型家长，习惯用情感和牺牲来激励孩子。',
      coach: '您是善于引导和支持的教练支持型家长，关注孩子的内在动力，用引导代替控制。',
      laissez_faire: '您是给孩子充分自由的放任无力型家长，对孩子的学习和成长基本放任自流。'
    };

    res.json(formatResponse(0, 'success', {
      assessmentId: assessment.id,
      score: result.score,
      typeResult: result.type,
      typeName: result.typeName,
      portrait: portraits[result.type] || '',
      isAuthorized: false
    }));
  } catch (error) {
    console.error('Submit assessment error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取测评结果
exports.getAssessment = async (req, res) => {
  try {
    const { id } = req.params;
    const visitorId = req.visitorId;
    const user = req.user;

    const assessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode' }]
    });

    if (!assessment) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    const typeNames = {
      task_driven: assessment.version === 'child' ? '任务驱动型探险家' : 
                   assessment.version === 'teen' ? '任务驱动型闯关者' : '监工型家长',
      interest_driven: assessment.version === 'child' ? '兴趣驱动型探险家' :
                       assessment.version === 'teen' ? '兴趣驱动型闯关者' : '悲情型家长',
      value_driven: assessment.version === 'child' ? '价值驱动型探险家' :
                    assessment.version === 'teen' ? '价值驱动型闯关者' : '教练支持型家长',
      supervisor: '监工型家长',
      emotional: '悲情型家长',
      laissez_faire: '放任无力型家长',
      coach: '教练支持型家长'
    };

    const portraits = {
      task_driven: '你是稳妥靠谱的路线执行者，是探险队里最能守住计划、保障安全的核心成员！',
      interest_driven: '你是充满好奇心的奇遇发现者，是探险队里总能找到新鲜事、带来惊喜的快乐源泉！',
      value_driven: '你是善于钻研的岛屿研究者，是探险队里能解开谜题、发现规律的智慧核心！',
      supervisor: '您是严于律己也严于要求孩子的监工型家长，关注结果和效率，善于设定规则和目标。',
      emotional: '您是对孩子充满期望和付出的悲情型家长，习惯用情感和牺牲来激励孩子。',
      coach: '您是善于引导和支持的教练支持型家长，关注孩子的内在动力，用引导代替控制。',
      laissez_faire: '您是给孩子充分自由的放任无力型家长，对孩子的学习和成长基本放任自流。'
    };

    const isAuthorized = !!assessment.authCodeId;

    let canViewCombo = false;
    if (isAuthorized && assessment.authCode && assessment.authCode.version === 'C') {
      const currentCompleted = !!(assessment.score && assessment.typeResult);
      if (currentCompleted) {
        const isParent = assessment.version === 'parent';
        const siblingVersions = isParent ? ['child', 'teen'] : ['parent'];
        const siblingAssessment = await Assessment.findOne({
          where: {
            userId: assessment.userId,
            version: { [Op.or]: siblingVersions },
            isDeleted: false,
            score: { [Op.ne]: null },
            typeResult: { [Op.ne]: null },
            authCodeId: { [Op.ne]: null },
            id: { [Op.ne]: assessment.id }
          },
          order: [['createdAt', 'DESC']]
        });
        canViewCombo = !!siblingAssessment;
      }
    }

    const response = {
      id: assessment.id,
      version: assessment.version,
      score: assessment.score,
      typeResult: assessment.typeResult,
      typeName: typeNames[assessment.typeResult] || assessment.typeResult,
      portrait: portraits[assessment.typeResult] || '',
      createdAt: assessment.createdAt,
      isAuthorized,
      canViewCombo
    };

    if (isAuthorized) {
      if (assessment.reportContent) {
        try {
          response.reportContent = JSON.parse(assessment.reportContent);
        } catch (e) {
          console.error('Failed to parse reportContent:', e);
          response.reportContent = assessment.reportContent;
        }
      }
    }

    res.json(formatResponse(0, 'success', response));
  } catch (error) {
    console.error('Get assessment error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 验证授权码
exports.validateAuthCode = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { code, assessmentId } = req.body;
    const visitorId = req.visitorId;
    const user = req.user;

    if (!code || code.length < 8 || code.length > 16) {
      return res.status(400).json(formatResponse(400, '授权码格式不正确', { error: 'AUTH_CODE_INVALID' }));
    }

    const authCode = await AuthCode.findOne({ where: { code } });

    if (!authCode) {
      return res.status(404).json(formatResponse(404, '授权码无效，请检查输入', { error: 'AUTH_CODE_NOT_FOUND' }));
    }

    const assessment = await Assessment.findOne({
      where: { id: assessmentId, userId: user.id }
    });

    if (!assessment) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    const versionMap = { child: 'E', teen: 'T', parent: 'P' };
    
    if (authCode.version === 'C') {
      return await handleCCodeValidation(authCode, assessment, user, versionMap, res);
    }
    
    if (authCode.status === 'used') {
      if (authCode.assessmentId !== parseInt(assessmentId)) {
        return res.status(409).json(formatResponse(409, '该授权码已被使用，请重新输入', { error: 'AUTH_CODE_USED' }));
      }
      return res.json(formatResponse(0, 'success', {
        valid: true,
        version: authCode.version,
        versionName: versionNames[authCode.version],
        canViewCombo: false
      }));
    }

    if (authCode.version !== versionMap[assessment.version]) {
      return res.status(400).json(formatResponse(400, '该授权码不适用于当前测评版本', { error: 'AUTH_CODE_VERSION_MISMATCH' }));
    }

    await authCode.update({
      status: 'used',
      assessmentId: assessment.id,
      usedAt: new Date()
    });

    await assessment.update({ authCodeId: authCode.id });

    res.json(formatResponse(0, 'success', {
      valid: true,
      version: authCode.version,
      versionName: versionNames[authCode.version],
      canViewCombo: false
    }));
  } catch (error) {
    console.error('Validate auth code error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

async function handleCCodeValidation(authCode, assessment, user, versionMap, res) {
  const now = new Date();
  const isChildOrTeen = ['child', 'teen'].includes(assessment.version);
  
  if (authCode.status === 'unused') {
    if (!versionMap[assessment.version]) {
      return res.status(400).json(formatResponse(400, '无效的测评版本', { error: 'INVALID_VERSION' }));
    }
    
    const updateData = {
      status: 'used',
      assessmentId: assessment.id,
      usedAt: now
    };
    
    if (isChildOrTeen) {
      updateData.childUsedAt = now;
    } else {
      updateData.parentUsedAt = now;
    }
    
    await authCode.update(updateData);

    await assessment.update({ authCodeId: authCode.id });

    console.log(`[C-Code] 首次使用绑定: code=${authCode.code}, assessmentId=${assessment.id}, version=${assessment.version}`);

    return res.json(formatResponse(0, 'success', {
      valid: true,
      version: 'C',
      versionName: versionNames['C'],
      unlockType: 'single',
      message: 'C码首次使用，已解锁当前版本报告'
    }));
  }
  
  if (authCode.status === 'used') {
    if (authCode.assessmentId === assessment.id) {
      const comboStatus = await checkComboUnlockStatus(assessment, user);
      
      return res.json(formatResponse(0, 'success', {
        valid: true,
        version: 'C',
        versionName: versionNames['C'],
        unlockType: comboStatus.canUnlock ? 'combo' : 'single',
        canUnlockCombo: comboStatus.canUnlock,
        comboStatus: comboStatus
      }));
    }
    
    const originalAssessment = await Assessment.findByPk(authCode.assessmentId);
    
    if (!originalAssessment) {
      return res.status(404).json(formatResponse(404, '授权码绑定的测评记录不存在'));
    }
    
    const currentIsChildOrTeen = ['child', 'teen'].includes(assessment.version);
    const currentIsParent = assessment.version === 'parent';
    const originalIsChildOrTeen = ['child', 'teen'].includes(originalAssessment.version);
    const originalIsParent = originalAssessment.version === 'parent';
    
    const isComplementaryVersion = (currentIsChildOrTeen && originalIsParent) || 
                                    (currentIsParent && originalIsChildOrTeen);
    
    if (!isComplementaryVersion) {
      return res.status(400).json(formatResponse(400, '该C码已用于同版本测评，无法重复使用', { error: 'C_CODE_SAME_VERSION' }));
    }
    
    if (!originalAssessment.score || !originalAssessment.typeResult) {
      return res.status(400).json(formatResponse(400, '请先完成另一版本的测评', { error: 'SIBLING_NOT_COMPLETED' }));
    }
    
    if (!assessment.score || !assessment.typeResult) {
      return res.status(400).json(formatResponse(400, '请先完成当前测评', { error: 'ASSESSMENT_NOT_COMPLETED' }));
    }
    
    await assessment.update({ authCodeId: authCode.id });
    
    const updateData = {};
    if (isChildOrTeen) {
      updateData.childUsedAt = now;
    } else {
      updateData.parentUsedAt = now;
    }
    await authCode.update(updateData);
    
    const comboResult = await generateComboReportPair(originalAssessment, assessment);
    
    console.log(`[C-Code] 解锁组合报告: code=${authCode.code}, originalId=${originalAssessment.id}, currentId=${assessment.id}`);

    return res.json(formatResponse(0, 'success', {
      valid: true,
      version: 'C',
      versionName: versionNames['C'],
      unlockType: 'combo',
      message: '双版本测评完成，已解锁组合报告',
      comboReport: comboResult
    }));
  }

  return res.status(400).json(formatResponse(400, '授权码状态异常', { error: 'AUTH_CODE_INVALID_STATUS' }));
}

async function checkComboUnlockStatus(assessment, user) {
  const result = {
    canUnlock: false,
    currentVersion: assessment.version,
    siblingVersion: null,
    siblingCompleted: false,
    hasComboReport: false
  };
  
  let targetVersions;
  if (['child', 'teen'].includes(assessment.version)) {
    targetVersions = ['parent'];
    result.siblingVersion = 'parent';
  } else {
    targetVersions = ['child', 'teen'];
    result.siblingVersion = 'child_or_teen';
  }
  
  const siblingAssessment = await Assessment.findOne({
    where: {
      userId: user.id,
      version: targetVersions,
      isDeleted: false,
      score: { [Op.ne]: null },
      typeResult: { [Op.ne]: null },
      authCodeId: { [Op.ne]: null }
    },
    order: [[col('Assessment.created_at'), 'DESC']]
  });
  
  if (siblingAssessment) {
    result.siblingCompleted = true;
    result.siblingVersion = siblingAssessment.version;
    
    if (assessment.score && assessment.typeResult) {
      result.canUnlock = true;
      result.hasComboReport = assessment.hasComboReport || siblingAssessment.hasComboReport;
    }
  }
  
  return result;
}

async function generateComboReportPair(assessment1, assessment2) {
  const { Assessment } = require('../models');
  const { generateReport } = require('../utils/helpers');
  
  let childAssessment, parentAssessment;
  
  if (['child', 'teen'].includes(assessment1.version)) {
    childAssessment = assessment1;
    parentAssessment = assessment2;
  } else {
    childAssessment = assessment2;
    parentAssessment = assessment1;
  }
  
  const comboReportContent = generateComboReport(childAssessment, parentAssessment);
  
  await assessment1.update({
    comboChildId: childAssessment.id,
    comboParentId: parentAssessment.id,
    hasComboReport: true
  });
  
  await assessment2.update({
    comboChildId: childAssessment.id,
    comboParentId: parentAssessment.id,
    hasComboReport: true
  });
  
  return {
    childAssessmentId: childAssessment.id,
    parentAssessmentId: parentAssessment.id,
    childType: childAssessment.typeResult,
    parentType: parentAssessment.typeResult,
    report: comboReportContent
  };
}

function generateComboReport(childAssessment, parentAssessment) {
  const parentTypeNames = {
    supervisor: '监工型家长',
    emotional: '悲情型家长',
    laissez_faire: '放任无力型家长',
    coach: '教练支持型家长'
  };
  
  const childTypeNames = {
    task_driven: '任务驱动型',
    interest_driven: '兴趣驱动型',
    value_driven: '价值驱动型'
  };
  
  const parentAdvice = {
    supervisor: {
      task_driven: '您的严格管控正好契合孩子的规则意识，但要注意给孩子自主空间，避免过度控制导致孩子失去内驱力。',
      interest_driven: '孩子的好奇心需要自由的空间来发展，建议适当放松管控，多关注孩子的兴趣点，用引导代替监督。',
      value_driven: '孩子有强烈的求知欲，过度管控会压制孩子的探索精神，建议多给孩子自主学习的空间，做孩子的支持者而非监督者。'
    },
    emotional: {
      task_driven: '孩子的任务导向可能会被您的情感压力加重负担，建议减少情感绑架，多给予正向鼓励。',
      interest_driven: '孩子需要轻松的氛围来发展兴趣，愧疚感会扼杀创造力，建议用欣赏的眼光看待孩子的独特之处。',
      value_driven: '孩子有强烈的自我价值追求，过度的情感压力会造成严重内耗，建议相信孩子的能力，给予无条件的支持。'
    },
    laissez_faire: {
      task_driven: '孩子虽然有规则意识，但缺乏必要的引导和支持，建议多参与孩子的学习过程，给予及时的鼓励和帮助。',
      interest_driven: '孩子需要稳定的支持来保持学习兴趣，完全放任容易导致三分钟热度，建议帮助孩子建立学习计划。',
      value_driven: '孩子有自主学习的能力，但仍需要家长的引导和脚手架，建议多和孩子交流学习心得，做孩子的成长伙伴。'
    },
    coach: {
      task_driven: '您和孩子的配合非常默契，您的支持能帮助孩子建立更强的自信，建议继续鼓励孩子尝试有挑战的任务。',
      interest_driven: '您的支持式教育完美契合孩子的兴趣驱动，建议帮助孩子把兴趣转化为持久的学习动力。',
      value_driven: '您和孩子的组合是理想的教育模式，您的支持能最大程度激发孩子的内驱力，建议继续给孩子足够的自主空间。'
    }
  };
  
  const parentType = parentAssessment.typeResult;
  const childType = childAssessment.typeResult;
  
  return {
    title: '亲子组合测评报告',
    child: {
      version: childAssessment.version,
      type: childType,
      typeName: childTypeNames[childType] || childType,
      score: childAssessment.score
    },
    parent: {
      type: parentType,
      typeName: parentTypeNames[parentType] || parentType,
      score: parentAssessment.score
    },
    compatibility: parentAdvice[parentType]?.[childType] || '建议根据孩子的特点调整教育方式，建立良好的亲子互动模式。',
    generatedAt: new Date().toISOString()
  };
}

// 获取历史测评记录
exports.getAssessmentHistory = async (req, res) => {
  try {
    const visitorId = req.visitorId;
    const user = req.user;

    const assessments = await Assessment.findAll({
      where: { userId: user.id, isDeleted: false },
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    });

    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    const result = assessments.map(a => ({
      id: a.id,
      version: a.version,
      typeName: typeNames[a.version]?.[a.typeResult] || a.typeResult,
      score: a.score,
      isAuthorized: !!a.authCodeId,
      createdAt: a.createdAt,
      comboChildId: a.comboChildId || null,
      comboParentId: a.comboParentId || null,
      hasComboReport: !!a.hasComboReport,
      isComboCode: a.authCode && a.authCode.version === 'C'
    }));

    res.json(formatResponse(0, 'success', { assessments: result }));
  } catch (error) {
    console.error('Get assessment history error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 查询同设备上另一版本的测评记录
exports.getSiblingAssessment = async (req, res) => {
  try {
    const { id } = req.params;
    const visitorId = req.visitorId;
    const user = req.user;

    // 查询当前assessment
    const currentAssessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false }
    });

    if (!currentAssessment) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    // 确定目标版本：child/teen → parent，parent → child/teen
    let targetVersions;
    if (currentAssessment.version === 'parent') {
      targetVersions = ['child', 'teen'];
    } else {
      targetVersions = ['parent'];
    }

    // 查询同设备的用户（包括当前用户）
    const siblings = await User.findAll({
      where: { visitorId: user.visitorId }
    });

    const siblingUserIds = siblings.map(u => u.id);

    // 查询另一版本的已完成测评
    const siblingAssessment = await Assessment.findOne({
      where: {
        userId: siblingUserIds,
        version: targetVersions,
        isDeleted: false,
        score: { [Op.ne]: null },
        typeResult: { [Op.ne]: null },
        authCodeId: { [Op.ne]: null }
      },
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    });

    if (!siblingAssessment) {
      return res.json(formatResponse(0, 'success', null));
    }

    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    const response = {
      id: siblingAssessment.id,
      version: siblingAssessment.version,
      typeName: typeNames[siblingAssessment.version]?.[siblingAssessment.typeResult] || siblingAssessment.typeResult,
      score: siblingAssessment.score,
      isAuthorized: !!siblingAssessment.authCodeId,
      createdAt: siblingAssessment.createdAt
    };

    console.log(`[SiblingAssessment] assessmentId=${id}, currentVersion=${currentAssessment.version}, siblingId=${siblingAssessment.id}, siblingVersion=${siblingAssessment.version}`);

    res.json(formatResponse(0, 'success', response));
  } catch (error) {
    console.error('Get sibling assessment error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

exports.canUnlockCombo = async (req, res) => {
  try {
    const { id } = req.params;
    const visitorId = req.visitorId;
    const user = req.user;

    const assessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    });

    if (!assessment) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    const result = {
      canUnlock: false,
      hasCCode: false,
      currentVersion: assessment.version,
      currentCompleted: !!(assessment.score && assessment.typeResult),
      siblingVersion: null,
      siblingCompleted: false,
      siblingAuthorized: false,
      hasComboReport: assessment.hasComboReport === 1
    };

    if (assessment.authCode && assessment.authCode.version === 'C') {
      result.hasCCode = true;
    }

    let targetVersions;
    if (['child', 'teen'].includes(assessment.version)) {
      targetVersions = ['parent'];
      result.siblingVersion = 'parent';
    } else {
      targetVersions = ['child', 'teen'];
      result.siblingVersion = 'child_or_teen';
    }

    const siblingAssessment = await Assessment.findOne({
      where: {
        userId: user.id,
        version: targetVersions,
        isDeleted: false,
        score: { [Op.ne]: null },
        typeResult: { [Op.ne]: null },
        authCodeId: { [Op.ne]: null }
      },
      include: [{ model: AuthCode, as: 'authCode', required: false }],
      order: [[col('Assessment.created_at'), 'DESC']]
    });

    if (siblingAssessment) {
      result.siblingCompleted = true;
      result.siblingVersion = siblingAssessment.version;
      result.siblingAuthorized = !!siblingAssessment.authCodeId;
      
      if (result.hasCCode && result.currentCompleted && result.siblingCompleted && result.siblingAuthorized) {
        result.canUnlock = true;
        
        if (!assessment.hasComboReport) {
          await assessment.update({ hasComboReport: true });
          result.hasComboReport = true;
          console.log(`[canUnlockCombo] 标记hasComboReport=true for assessmentId=${id}`);
        }
      }
    }

    console.log(`[canUnlockCombo] assessmentId=${id}, canUnlock=${result.canUnlock}, hasCCode=${result.hasCCode}, currentCompleted=${result.currentCompleted}, siblingCompleted=${result.siblingCompleted}`);

    res.json(formatResponse(0, 'success', result));
  } catch (error) {
    console.error('Can unlock combo error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 通过授权码查找已绑定的报告（用于清除数据后恢复报告查看）
exports.getAssessmentByAuthCode = async (req, res) => {
  try {
    const { code } = req.params;
    const visitorId = req.visitorId;
    const user = req.user;

    if (!code || code.length < 8 || code.length > 16) {
      return res.status(400).json(formatResponse(400, '授权码格式不正确'));
    }

    const authCode = await AuthCode.findOne({ where: { code } });

    if (!authCode) {
      return res.status(404).json(formatResponse(404, '授权码不存在'));
    }

    if (authCode.status === 'unused') {
      return res.status(400).json(formatResponse(400, '该授权码尚未使用'));
    }

    const assessment = await Assessment.findOne({
      where: { id: authCode.assessmentId, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode' }]
    });

    if (!assessment) {
      return res.status(404).json(formatResponse(404, '绑定的测评记录不存在'));
    }

    const typeNames = {
      task_driven: assessment.version === 'child' ? '任务驱动型探险家' : 
                   assessment.version === 'teen' ? '任务驱动型闯关者' : '监工型家长',
      interest_driven: assessment.version === 'child' ? '兴趣驱动型探险家' :
                       assessment.version === 'teen' ? '兴趣驱动型闯关者' : '悲情型家长',
      value_driven: assessment.version === 'child' ? '价值驱动型探险家' :
                    assessment.version === 'teen' ? '价值驱动型闯关者' : '教练支持型家长',
      supervisor: '监工型家长',
      emotional: '悲情型家长',
      laissez_faire: '放任无力型家长',
      coach: '教练支持型家长'
    };

    const portraits = {
      task_driven: '你是稳妥靠谱的路线执行者，是探险队里最能守住计划、保障安全的核心成员！',
      interest_driven: '你是充满好奇心的奇遇发现者，是探险队里总能找到新鲜事、带来惊喜的快乐源泉！',
      value_driven: '你是善于钻研的岛屿研究者，是探险队里能解开谜题、发现规律的智慧核心！',
      supervisor: '您是严于律己也严于要求孩子的监工型家长，关注结果和效率，善于设定规则和目标。',
      emotional: '您是对孩子充满期望和付出的悲情型家长，习惯用情感和牺牲来激励孩子。',
      coach: '您是善于引导和支持的教练支持型家长，关注孩子的内在动力，用引导代替控制。',
      laissez_faire: '您是给孩子充分自由的放任无力型家长，对孩子的学习和成长基本放任自流。'
    };

    const response = {
      id: assessment.id,
      version: assessment.version,
      score: assessment.score,
      typeResult: assessment.typeResult,
      typeName: typeNames[assessment.typeResult] || assessment.typeResult,
      portrait: portraits[assessment.typeResult] || '',
      createdAt: assessment.createdAt,
      isAuthorized: true,
      isReclaimed: assessment.userId !== user.id
    };

    if (assessment.reportContent) {
      try {
        response.reportContent = JSON.parse(assessment.reportContent);
      } catch (e) {
        response.reportContent = assessment.reportContent;
      }
    }

// C-code combo logic: find sibling assessment from same user
    if (authCode.version === 'C') {
      response.isComboCode = true;

      const currentCompleted = !!(assessment.score && assessment.typeResult);
      const currentVersion = assessment.version;
      const isParent = currentVersion === 'parent';
      const siblingVersions = isParent ? ['child', 'teen'] : ['parent'];

      const sibling = await Assessment.findOne({
        where: {
          userId: assessment.userId,
          version: { [Op.or]: siblingVersions },
          isDeleted: false,
          score: { [Op.ne]: null },
          typeResult: { [Op.ne]: null },
          authCodeId: { [Op.ne]: null },
          id: { [Op.ne]: assessment.id }
        },
        order: [['createdAt', 'DESC']]
      });

      if (sibling && currentCompleted) {
        response.siblingAssessmentId = sibling.id;
        response.siblingVersion = sibling.version;
        response.canViewCombo = true;

        const siblingTypeNames = {
          task_driven: sibling.version === 'child' ? '任务驱动型探险家' : 
                       sibling.version === 'teen' ? '任务驱动型闯关者' : '监工型家长',
          interest_driven: sibling.version === 'child' ? '兴趣驱动型探险家' :
                           sibling.version === 'teen' ? '兴趣驱动型闯关者' : '悲情型家长',
          value_driven: sibling.version === 'child' ? '价值驱动型探险家' :
                        sibling.version === 'teen' ? '价值驱动型闯关者' : '教练支持型家长',
          supervisor: '监工型家长',
          emotional: '悲情型家长',
          laissez_faire: '放任无力型家长',
          coach: '教练支持型家长'
        };
        const siblingPortraits = {
          task_driven: '你是稳妥靠谱的路线执行者，是探险队里最能守住计划、保障安全的核心成员！',
          interest_driven: '你是充满好奇心的奇遇发现者，是探险队里总能找到新鲜事、带来惊喜的快乐源泉！',
          value_driven: '你是善于钻研的岛屿研究者，是探险队里能解开谜题、发现规律的智慧核心！',
          supervisor: '您是严于律己也严于要求孩子的监工型家长，关注结果和效率，善于设定规则和目标。',
          emotional: '您是对孩子充满期望和付出的悲情型家长，习惯用情感和牺牲来激励孩子。',
          coach: '您是善于引导和支持的教练支持型家长，关注孩子的内在动力，用引导代替控制。',
          laissez_faire: '您是给孩子充分自由的放任无力型家长，对孩子的学习和成长基本放任自流。'
        };
        const siblingAuthorized = !!sibling.authCodeId;
        response.siblingReport = {
          id: sibling.id,
          version: sibling.version,
          score: sibling.score,
          typeResult: sibling.typeResult,
          typeName: siblingTypeNames[sibling.typeResult] || sibling.typeResult,
          portrait: siblingPortraits[sibling.typeResult] || '',
          isAuthorized: siblingAuthorized
        };
        if (siblingAuthorized && sibling.reportContent) {
          try {
            response.siblingReport.reportContent = JSON.parse(sibling.reportContent);
          } catch (e) {
            response.siblingReport.reportContent = sibling.reportContent;
          }
        }
      } else {
        response.siblingAssessmentId = null;
        response.siblingVersion = null;
        response.canViewCombo = false;
      }
    } else {
      response.isComboCode = false;
    }

    console.log(`[getAssessmentByAuthCode] code=${code}, assessmentId=${assessment.id}, userId=${user.id}, originalUserId=${assessment.userId}, isReclaimed=${response.isReclaimed}`);

    res.json(formatResponse(0, 'success', response));
  } catch (error) {
    console.error('Get assessment by auth code error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取组合报告
exports.getComboReport = async (req, res) => {
  try {
    const { id } = req.params;
    const visitorId = req.visitorId;
    const user = req.user;

    console.log(`[getComboReport] 开始获取组合报告: assessmentId=${id}, visitorId=${visitorId}`);

    // 2. 查询当前assessment
    const currentAssessment = await Assessment.findOne({
      where: { id, userId: user.id, isDeleted: false },
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    });

    if (!currentAssessment) {
      console.log(`[getComboReport] 测评记录不存在: id=${id}`);
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    // 3. 验证是否已使用C码解锁
    const authCode = currentAssessment.authCode;
    if (!authCode || authCode.version !== 'C') {
      console.log(`[getComboReport] 未使用C码解锁: assessmentId=${id}`);
      return res.status(403).json(formatResponse(403, '请先使用C码解锁组合报告', { error: 'C_CODE_REQUIRED' }));
    }

    // 3.5 当前测评必须已完成
    if (!currentAssessment.score || !currentAssessment.typeResult) {
      return res.status(400).json(formatResponse(400, '请先完成当前测评', { error: 'ASSESSMENT_NOT_COMPLETED' }));
    }

    // 4. 查询关联的另一版本assessment（必须已完成且已授权）
    let targetVersions;
    if (['child', 'teen'].includes(currentAssessment.version)) {
      targetVersions = ['parent'];
    } else {
      targetVersions = ['child', 'teen'];
    }

    const siblingAssessment = await Assessment.findOne({
      where: {
        userId: user.id,
        version: targetVersions,
        isDeleted: false,
        score: { [Op.ne]: null },
        typeResult: { [Op.ne]: null },
        authCodeId: { [Op.ne]: null }
      },
      include: [{ model: AuthCode, as: 'authCode', required: false }],
      order: [[col('Assessment.created_at'), 'DESC']]
    });

    if (!siblingAssessment) {
      console.log(`[getComboReport] 未找到已授权的另一版本测评: currentId=${id}`);
      return res.status(404).json(formatResponse(404, '请先解锁另一版本的测评报告', { error: 'SIBLING_NOT_FOUND' }));
    }

    // 5. 当前测评已使用C码 + 两版本均已完成 = 可查看组合报告（PRD: 同一设备两版本完成后自动解锁）

    // 6. 确定child和parent assessment
    let childAssessment, parentAssessment;
    if (['child', 'teen'].includes(currentAssessment.version)) {
      childAssessment = currentAssessment;
      parentAssessment = siblingAssessment;
    } else {
      childAssessment = siblingAssessment;
      parentAssessment = currentAssessment;
    }

    // 7. 导入并使用 reports.js 中的 getComboReport
    const { getComboReport } = require('../data/reports');
    const comboReport = getComboReport(parentAssessment.typeResult, childAssessment.typeResult);

    if (!comboReport) {
      console.log(`[getComboReport] 无法生成组合报告: childType=${childAssessment.typeResult}, parentType=${parentAssessment.typeResult}`);
      return res.status(500).json(formatResponse(500, '生成组合报告失败'));
    }

    // 8. 更新assessment的combo关联
    if (!currentAssessment.comboChildId || !currentAssessment.comboParentId) {
      await currentAssessment.update({
        comboChildId: childAssessment.id,
        comboParentId: parentAssessment.id,
        hasComboReport: true
      });
    }

    if (!siblingAssessment.comboChildId || !siblingAssessment.comboParentId) {
      await siblingAssessment.update({
        comboChildId: childAssessment.id,
        comboParentId: parentAssessment.id,
        hasComboReport: true
      });
    }

    console.log(`[getComboReport] 成功获取组合报告: assessmentId=${id}, parentType=${parentAssessment.typeResult}, childType=${childAssessment.typeResult}`);

    res.json(formatResponse(0, 'success', {
      assessmentId: parseInt(id),
      comboReport,
      childAssessment: {
        id: childAssessment.id,
        version: childAssessment.version,
        type: childAssessment.typeResult,
        score: childAssessment.score
      },
      parentAssessment: {
        id: parentAssessment.id,
        version: parentAssessment.version,
        type: parentAssessment.typeResult,
        score: parentAssessment.score
      }
    }));
  } catch (error) {
    console.error('Get combo report error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

exports.generateShareImage = async (req, res) => {
  try {
    const { id } = req.params;
    const { type = 'single' } = req.query;

    const assessment = await Assessment.findByPk(id, {
      include: [
        { model: User, as: 'user', attributes: ['id', 'visitorId'] },
        { model: AuthCode, as: 'authCode', attributes: ['id', 'code', 'version'] }
      ]
    });

    if (!assessment) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    // IDOR protection: verify the requesting visitor owns this assessment
    if (!assessment.user || assessment.user.visitorId !== req.visitorId) {
      return res.status(403).json(formatResponse(403, '无权访问该测评记录'));
    }

    const shareData = {
      assessmentId: assessment.id,
      version: assessment.version,
      type: assessment.typeResult,
      score: assessment.score,
      createdAt: assessment.createdAt,
      shareUrl: `${req.protocol}://${req.get('host')}/report/${id}`,
      type: type
    };

    res.json(formatResponse(0, 'success', shareData));
  } catch (error) {
    console.error('Generate share image error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};
