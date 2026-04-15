const { validationResult } = require('express-validator');
const { Admin, AuditLog, User, Assessment, AuthCode } = require('../models');
const { generateTokens, verifyPassword, hashPassword, formatResponse, generateReport } = require('../utils/helpers');
const { col, Op } = require('sequelize');
const dayjs = require('dayjs');
const XLSX = require('xlsx');

// 管理员登录
exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { username, password } = req.body;

    const admin = await Admin.findOne({ where: { username, isActive: 1 } });
    if (!admin) {
      return res.status(401).json(formatResponse(401, '用户名或密码错误'));
    }

    const isValid = await verifyPassword(password, admin.passwordHash);
    if (!isValid) {
      return res.status(401).json(formatResponse(401, '用户名或密码错误'));
    }

    await admin.update({ lastLoginAt: new Date() });

    const tokens = generateTokens({ adminId: admin.id, username: admin.username, isSuperAdmin: admin.isSuperAdmin });

    res.json(formatResponse(0, 'success', {
      id: admin.id,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: 7200,
      isSuperAdmin: admin.isSuperAdmin
    }));
  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 管理员登出
exports.logout = async (req, res) => {
  res.json(formatResponse(0, 'success'));
};

// 获取统计总览
exports.getOverview = async (req, res) => {
  try {
    const totalAssessments = await Assessment.count({ where: { isDeleted: false } });
    const totalUsers = await User.count();
    
    const today = dayjs().startOf('day').toDate();
    const todayAssessments = await Assessment.count({ 
      where: { createdAt: { [Op.gte]: today }, isDeleted: false } 
    });

    const versionDistribution = await Assessment.findAll({
      where: { isDeleted: false },
      attributes: ['version', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
      group: ['version']
    });

    const typeDistribution = await Assessment.findAll({
      where: { isDeleted: false },
      attributes: ['typeResult', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
      group: ['typeResult']
    });

    const authCodeStats = await AuthCode.findAll({
      attributes: ['status', [AuthCode.sequelize.fn('COUNT', '*'), 'count']],
      group: ['status']
    });

    res.json(formatResponse(0, 'success', {
      totalAssessments,
      totalUsers,
      todayAssessments,
      versionDistribution: versionDistribution.reduce((acc, item) => {
        acc[item.version] = parseInt(item.get('count'));
        return acc;
      }, {}),
      typeDistribution: typeDistribution.reduce((acc, item) => {
        acc[item.typeResult] = parseInt(item.get('count'));
        return acc;
      }, {}),
      authCodeStats: {
        total: authCodeStats.reduce((sum, item) => sum + parseInt(item.get('count')), 0),
        used: parseInt(authCodeStats.find(i => i.status === 'used')?.get('count') || 0),
        unused: parseInt(authCodeStats.find(i => i.status === 'unused')?.get('count') || 0)
      }
    }));
  } catch (error) {
    console.error('Get overview error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取趋势数据
exports.getTrends = async (req, res) => {
  try {
    const { startDate, endDate, version } = req.query;
    
    const start = dayjs(startDate || dayjs().subtract(30, 'day')).startOf('day');
    const end = dayjs(endDate || dayjs()).endOf('day');
    
    const where = { 
      createdAt: { [Op.between]: [start.toDate(), end.toDate()] },
      isDeleted: false 
    };
    if (version) where.version = version;

    const assessments = await Assessment.findAll({
      where,
      attributes: ['createdAt', 'version', 'hasComboReport', 'authCodeId'],
      include: [{ model: AuthCode, as: 'authCode', attributes: ['version'], required: false }],
      order: [[col('Assessment.created_at'), 'ASC']]
    });

    const dates = [];
    const counts = [];
    const versionBreakdown = { E: [], T: [], P: [], C: [], comboReport: [] };

    let currentDate = start;
    while (currentDate.isBefore(end) || currentDate.isSame(end, 'day')) {
      const dateStr = currentDate.format('YYYY-MM-DD');
      dates.push(dateStr);

      const dayAssessments = assessments.filter(a =>
        dayjs(a.createdAt).format('YYYY-MM-DD') === dateStr
      );

      counts.push(dayAssessments.length);
      versionBreakdown.E.push(dayAssessments.filter(a => a.authCode?.version === 'E').length);
      versionBreakdown.T.push(dayAssessments.filter(a => a.authCode?.version === 'T').length);
      versionBreakdown.P.push(dayAssessments.filter(a => a.authCode?.version === 'P').length);
      versionBreakdown.C.push(dayAssessments.filter(a => a.authCode?.version === 'C').length);
      versionBreakdown.comboReport.push(dayAssessments.filter(a => a.hasComboReport === true || a.hasComboReport === 1).length);

      currentDate = currentDate.add(1, 'day');
    }

    dates.reverse();
    counts.reverse();
    versionBreakdown.E.reverse();
    versionBreakdown.T.reverse();
    versionBreakdown.P.reverse();
    versionBreakdown.C.reverse();
    versionBreakdown.comboReport.reverse();

    res.json(formatResponse(0, 'success', { dates, counts, versionBreakdown }));
  } catch (error) {
    console.error('Get trends error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 批量生成授权码
exports.generateAuthCodes = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { version, count } = req.body;
    const { generateAuthCode } = require('../utils/helpers');
    
    const codes = [];
    for (let i = 0; i < count; i++) {
      let code;
      let attempts = 0;
      do {
        code = generateAuthCode(version);
        attempts++;
      } while (attempts < 10 && await AuthCode.findOne({ where: { code } }));
      
      codes.push(code);
      await AuthCode.create({ code, version });
    }

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'GENERATE_AUTH_CODES',
      targetType: 'auth_code',
      details: { version, count }
    });

    res.json(formatResponse(0, 'success', { generated: count, codes }));
  } catch (error) {
    console.error('Generate auth codes error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取授权码列表
exports.getAuthCodes = async (req, res) => {
  try {
    const { page = 1, pageSize = 50, version, status, keyword, startDate, endDate } = req.query;
    const where = {};
    
    if (version) where.version = version;
    if (status) where.status = status;
    if (keyword) where.code = { [Op.like]: `%${keyword}%` };
    if (startDate && endDate) {
      where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] };
    }

    const { count, rows } = await AuthCode.findAndCountAll({
      where,
      limit: parseInt(pageSize),
      offset: (parseInt(page) - 1) * parseInt(pageSize),
      order: [[col('AuthCode.created_at'), 'DESC']],
      include: [{ model: Assessment, as: 'assessment', required: false }]
    });

    const versionNames = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' };

    res.json(formatResponse(0, 'success', {
      total: count,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      codes: rows.map(code => ({
        id: code.id,
        code: code.code,
        version: code.version,
        versionName: versionNames[code.version],
        status: code.status,
        assessmentId: code.assessmentId,
        usedAt: code.usedAt,
        childUsedAt: code.childUsedAt,
        parentUsedAt: code.parentUsedAt,
        createdAt: code.createdAt
      }))
    }));
  } catch (error) {
    console.error('Get auth codes error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取用户列表
exports.getUsers = async (req, res) => {
  try {
    const { page = 1, pageSize = 50, keyword, version, startDate, endDate } = req.query;
    const where = {};
    
    if (keyword) {
      where[Op.or] = [
        { visitorId: { [Op.like]: `%${keyword}%` } },
        { id: { [Op.like]: `%${keyword}%` } }
      ];
    }
    if (startDate && endDate) {
      where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] };
    }

    const { count, rows } = await User.findAndCountAll({
      where,
      limit: parseInt(pageSize),
      offset: (parseInt(page) - 1) * parseInt(pageSize),
      order: [[col('User.created_at'), 'DESC']]
    });

    const usersWithCount = await Promise.all(rows.map(async user => {
      const assessmentCount = await Assessment.count({ where: { userId: user.id } });
      return {
        id: user.id,
        visitorId: user.visitorId,
        ip: user.ip,
        source: user.source,
        assessmentCount,
        createdAt: user.createdAt,
        lastActiveAt: user.lastActiveAt
      };
    }));

    res.json(formatResponse(0, 'success', {
      total: count,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      users: usersWithCount
    }));
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取测评记录列表
exports.getAssessments = async (req, res) => {
  try {
    const { page = 1, pageSize = 50, version, type, startDate, endDate, keyword } = req.query;
    const where = { isDeleted: false };
    
    if (version) where.version = version;
    if (type) where.typeResult = type;
    if (startDate && endDate) {
      where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] };
    }

    if (keyword) {
      where[Op.or] = [
        { userId: { [Op.like]: `%${keyword}%` } },
        { id: { [Op.like]: `%${keyword}%` } },
        { '$user.visitor_id$': { [Op.like]: `%${keyword}%` } },
        { '$authCode.code$': { [Op.like]: `%${keyword}%` } }
      ];
    }

    const { count, rows } = await Assessment.findAndCountAll({
      where,
      limit: parseInt(pageSize),
      offset: (parseInt(page) - 1) * parseInt(pageSize),
      order: [[col('Assessment.created_at'), 'DESC']],
      subQuery: false,
      include: [
        { model: User, as: 'user', required: false },
        { model: AuthCode, as: 'authCode', required: false }
      ]
    });

    const versionNames = { child: '儿童版', teen: '青少年版', parent: '家长版' };
    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    res.json(formatResponse(0, 'success', {
      total: count,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      assessments: rows.map(a => ({
        id: a.id,
        userId: a.userId,
        visitorId: a.user?.visitorId,
        version: a.version,
        versionName: versionNames[a.version],
        score: a.score,
        typeResult: a.typeResult,
        typeName: typeNames[a.version]?.[a.typeResult] || a.typeResult,
        authCode: a.authCode?.code,
        isDeleted: a.isDeleted,
        createdAt: a.createdAt
      }))
    }));
  } catch (error) {
    console.error('Get assessments error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 删除测评记录（逻辑删除）
exports.deleteAssessment = async (req, res) => {
  try {
    const { id } = req.params;
    const { password, reason } = req.body;

    if (!password) {
      return res.status(400).json(formatResponse(400, '请输入管理员密码'));
    }

    const admin = await Admin.findByPk(req.admin.adminId);
    const isValid = await verifyPassword(password, admin.passwordHash);
    
    if (!isValid) {
      return res.status(403).json(formatResponse(403, '密码验证失败'));
    }

    const assessment = await Assessment.findByPk(id);
    if (!assessment) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    await assessment.update({ isDeleted: 1 });

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'DELETE_ASSESSMENT',
      targetType: 'assessment',
      targetId: id,
      details: { reason }
    });

    res.json(formatResponse(0, 'success'));
  } catch (error) {
    console.error('Delete assessment error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 删除授权码
exports.deleteAuthCode = async (req, res) => {
  try {
    const { id } = req.params;

    const authCode = await AuthCode.findByPk(id);
    if (!authCode) {
      return res.status(404).json(formatResponse(404, '授权码不存在'));
    }

    if (authCode.status === 'used') {
      return res.status(400).json(formatResponse(400, '已使用的授权码无法删除'));
    }

    await authCode.destroy();

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'DELETE_AUTH_CODE',
      targetType: 'auth_code',
      targetId: id
    });

    res.json(formatResponse(0, 'success'));
  } catch (error) {
    console.error('Delete auth code error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取单个用户
exports.getUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id, {
      include: [{ model: Assessment, as: 'assessments', where: { isDeleted: false }, required: false }]
    });

    if (!user) {
      return res.status(404).json(formatResponse(404, '用户不存在'));
    }

    const assessments = await Assessment.findAll({
      where: { userId: id, isDeleted: false },
      order: [[col('Assessment.created_at'), 'DESC']]
    });

    res.json(formatResponse(0, 'success', {
      id: user.id,
      visitorId: user.visitorId,
      ip: user.ip,
      source: user.source,
      assessmentCount: assessments.length,
      assessments: assessments.map(a => ({
        id: a.id,
        version: a.version,
        score: a.score,
        typeResult: a.typeResult,
        createdAt: a.createdAt
      })),
      createdAt: user.createdAt,
      lastActiveAt: user.lastActiveAt
    }));
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

exports.getDistribution = async (req, res) => {
  try {
    const versionDistribution = await Assessment.findAll({
      where: { isDeleted: false },
      attributes: ['version', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
      group: ['version']
    });

    const typeDistribution = await Assessment.findAll({
      where: { isDeleted: false },
      attributes: ['version', 'typeResult', [Assessment.sequelize.fn('COUNT', '*'), 'count']],
      group: ['version', 'typeResult']
    });

    const scoreDistribution = await Assessment.findAll({
      where: { isDeleted: false },
      attributes: [
        'version',
        [Assessment.sequelize.fn('MIN', Assessment.sequelize.col('score')), 'minScore'],
        [Assessment.sequelize.fn('MAX', Assessment.sequelize.col('score')), 'maxScore'],
        [Assessment.sequelize.fn('AVG', Assessment.sequelize.col('score')), 'avgScore']
      ],
      group: ['version']
    });

    res.json(formatResponse(0, 'success', {
      versionDistribution: versionDistribution.reduce((acc, item) => {
        acc[item.version] = parseInt(item.get('count'));
        return acc;
      }, {}),
      typeDistribution: typeDistribution.reduce((acc, item) => {
        if (!acc[item.version]) acc[item.version] = {};
        acc[item.version][item.typeResult] = parseInt(item.get('count'));
        return acc;
      }, {}),
      scoreDistribution: scoreDistribution.reduce((acc, item) => {
        acc[item.version] = {
          min: parseInt(item.get('minScore')),
          max: parseInt(item.get('maxScore')),
          avg: parseFloat(parseFloat(item.get('avgScore')).toFixed(1))
        };
        return acc;
      }, {})
    }));
  } catch (error) {
    console.error('Get distribution error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

exports.getUserAssessments = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, pageSize = 50 } = req.query;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json(formatResponse(404, '用户不存在'));
    }

    const { count, rows } = await Assessment.findAndCountAll({
      where: { userId: id, isDeleted: false },
      limit: parseInt(pageSize),
      offset: (parseInt(page) - 1) * parseInt(pageSize),
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    });

    const versionNames = { child: '儿童版', teen: '青少年版', parent: '家长版' };
    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    res.json(formatResponse(0, 'success', {
      total: count,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      userId: id,
      visitorId: user.visitorId,
      assessments: rows.map(a => ({
        id: a.id,
        version: a.version,
        versionName: versionNames[a.version],
        score: a.score,
        typeResult: a.typeResult,
        typeName: typeNames[a.version]?.[a.typeResult] || a.typeResult,
        authCode: a.authCode?.code,
        createdAt: a.createdAt
      }))
    }));
  } catch (error) {
    console.error('Get user assessments error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取单个测评记录
exports.getAssessment = async (req, res) => {
  try {
    const { id } = req.params;

    const assessment = await Assessment.findByPk(id, {
      include: [
        { model: User, as: 'user', required: false },
        { model: AuthCode, as: 'authCode', required: false }
      ]
    });

    if (!assessment || assessment.isDeleted) {
      return res.status(404).json(formatResponse(404, '测评记录不存在'));
    }

    const versionNames = { child: '儿童版', teen: '青少年版', parent: '家长版' };
    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    res.json(formatResponse(0, 'success', {
      id: assessment.id,
      userId: assessment.userId,
      visitorId: assessment.user?.visitorId,
      version: assessment.version,
      versionName: versionNames[assessment.version],
      score: assessment.score,
      typeResult: assessment.typeResult,
      typeName: typeNames[assessment.version]?.[assessment.typeResult] || assessment.typeResult,
      answers: assessment.answers,
      reportContent: generateReport(assessment.version, { type: assessment.typeResult, score: assessment.score }),
      authCode: assessment.authCode?.code,
      isDeleted: assessment.isDeleted,
      createdAt: assessment.createdAt
    }));
  } catch (error) {
    console.error('Get assessment error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 导出测评记录
exports.exportAssessments = async (req, res) => {
  try {
    const { startDate, endDate, version, type } = req.query;
    const where = { isDeleted: false };
    
    if (version) where.version = version;
    if (type) where.typeResult = type;
    if (startDate && endDate) {
      where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] };
    }

    const assessments = await Assessment.findAll({
      where,
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [
        { model: User, as: 'user', required: false },
        { model: AuthCode, as: 'authCode', required: false }
      ]
    });

    const versionNames = { child: '儿童版', teen: '青少年版', parent: '家长版' };
    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    const excelData = assessments.map(a => ({
      '测评ID': a.id,
      '用户ID': a.userId,
      '访客ID': a.user?.visitorId || '',
      '版本': versionNames[a.version] || a.version,
      '类型': typeNames[a.version]?.[a.typeResult] || a.typeResult,
      '分数': a.score,
      '授权码': a.authCode?.code || '',
      '授权码状态': a.authCode?.status === 'used' ? '已使用' : (a.authCode?.status === 'unused' ? '未使用' : ''),
      '测评时间': dayjs(a.createdAt).format('YYYY-MM-DD HH:mm:ss')
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    
    ws['!cols'] = [
      { wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 12 },
      { wch: 20 }, { wch: 10 }, { wch: 16 }, { wch: 12 }, { wch: 20 }
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, '测评记录');
    
    const filename = `assessments_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`;
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    
    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'EXPORT_ASSESSMENTS',
      targetType: 'assessment',
      details: { count: assessments.length, filters: { startDate, endDate, version, type } }
    });
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    
    res.send(buffer);
  } catch (error) {
    console.error('Export assessments error:', error);
    res.status(500).json(formatResponse(500, '导出失败'));
  }
};

// 导出授权码
exports.exportAuthCodes = async (req, res) => {
  try {
    const { version, status, startDate, endDate } = req.query;
    const where = {};
    
    if (version) where.version = version;
    if (status) where.status = status;
    if (startDate && endDate) {
      where.createdAt = { [Op.between]: [new Date(startDate), new Date(endDate)] };
    }

    const authCodes = await AuthCode.findAll({
      where,
      order: [[col('AuthCode.created_at'), 'DESC']],
      include: [{ model: Assessment, as: 'assessment', required: false }]
    });

    const versionNames = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' };

    const excelData = authCodes.map(code => ({
      '授权码': code.code,
      '版本': versionNames[code.version] || code.version,
      '状态': code.status === 'used' ? '已使用' : '未使用',
      '创建时间': dayjs(code.createdAt).format('YYYY-MM-DD HH:mm:ss'),
      '使用时间': code.usedAt ? dayjs(code.usedAt).format('YYYY-MM-DD HH:mm:ss') : '',
      '儿童/青少年使用时间': code.childUsedAt ? dayjs(code.childUsedAt).format('YYYY-MM-DD HH:mm:ss') : '',
      '家长使用时间': code.parentUsedAt ? dayjs(code.parentUsedAt).format('YYYY-MM-DD HH:mm:ss') : '',
      '绑定测评ID': code.assessment?.id || ''
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(excelData);
    
    ws['!cols'] = [{ wch: 16 }, { wch: 12 }, { wch: 10 }, { wch: 20 }, { wch: 20 }, { wch: 22 }, { wch: 20 }, { wch: 12 }];
    
    XLSX.utils.book_append_sheet(wb, ws, '授权码');
    
    const filename = `auth-codes_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`;
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    
    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'EXPORT_AUTH_CODES',
      targetType: 'auth_code',
      details: { count: authCodes.length, filters: { version, status, startDate, endDate } }
    });
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    
    res.send(buffer);
  } catch (error) {
    console.error('Export auth codes error:', error);
    res.status(500).json(formatResponse(500, '导出失败'));
  }
};

// 导出用户数据
exports.exportUserData = async (req, res) => {
  try {
    const { id } = req.params;
    const { format = 'excel' } = req.query;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json(formatResponse(404, '用户不存在'));
    }

    const assessments = await Assessment.findAll({
      where: { userId: id, isDeleted: false },
      order: [[col('Assessment.created_at'), 'DESC']],
      include: [{ model: AuthCode, as: 'authCode', required: false }]
    });

    const usedAuthCodes = await AuthCode.findAll({
      where: { assessmentId: assessments.map(a => a.id) },
      order: [['usedAt', 'DESC']]
    });

    if (format === 'json') {
      const userData = {
        user: {
          id: user.id,
          visitorId: user.visitorId,
          ip: user.ip,
          source: user.source,
          createdAt: user.createdAt,
          lastActiveAt: user.lastActiveAt
        },
        assessments: assessments.map(a => ({
          id: a.id,
          version: a.version,
          score: a.score,
          typeResult: a.typeResult,
          answers: a.answers,
          authCode: a.authCode?.code,
          createdAt: a.createdAt
        })),
        authCodeUsage: usedAuthCodes.map(code => ({
          code: code.code,
          version: code.version,
          usedAt: code.usedAt,
          assessmentId: code.assessmentId
        }))
      };

      const filename = `user-${id}-data_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.json`;
      const buffer = Buffer.from(JSON.stringify(userData, null, 2), 'utf-8');

      await AuditLog.create({
        adminId: req.admin.adminId,
        action: 'EXPORT_USER_DATA',
        targetType: 'user',
        targetId: id,
        details: { format: 'json', userId: id }
      });

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', buffer.length);
      
      return res.send(buffer);
    }

    const wb = XLSX.utils.book_new();
    const versionNames = { child: '儿童版', teen: '青少年版', parent: '家长版' };
    const versionCodeNames = { E: '儿童版', T: '青少年版', P: '家长版', C: '组合版' };
    const typeNames = {
      child: { task_driven: '任务驱动型探险家', interest_driven: '兴趣驱动型探险家', value_driven: '价值驱动型探险家' },
      teen: { task_driven: '任务驱动型闯关者', interest_driven: '兴趣驱动型闯关者', value_driven: '价值驱动型闯关者' },
      parent: { supervisor: '监工型家长', emotional: '悲情型家长', laissez_faire: '放任无力型家长', coach: '教练支持型家长' }
    };

    const userData = [{
      '用户ID': user.id,
      '访客ID': user.visitorId,
      'IP地址': user.ip || '',
      '来源': user.source || '',
      '注册时间': dayjs(user.createdAt).format('YYYY-MM-DD HH:mm:ss'),
      '最后活跃': user.lastActiveAt ? dayjs(user.lastActiveAt).format('YYYY-MM-DD HH:mm:ss') : '',
      '测评次数': assessments.length
    }];
    const wsUser = XLSX.utils.json_to_sheet(userData);
    wsUser['!cols'] = [{ wch: 12 }, { wch: 20 }, { wch: 15 }, { wch: 12 }, { wch: 20 }, { wch: 20 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, wsUser, '用户信息');

    const assessmentData = assessments.map(a => ({
      '测评ID': a.id,
      '版本': versionNames[a.version] || a.version,
      '类型': typeNames[a.version]?.[a.typeResult] || a.typeResult,
      '分数': a.score,
      '授权码': a.authCode?.code || '',
      '测评时间': dayjs(a.createdAt).format('YYYY-MM-DD HH:mm:ss')
    }));
    const wsAssessments = XLSX.utils.json_to_sheet(assessmentData);
    wsAssessments['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 20 }, { wch: 10 }, { wch: 16 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, wsAssessments, '测评记录');

    const authCodeData = usedAuthCodes.map(code => ({
      '授权码': code.code,
      '版本': versionCodeNames[code.version] || code.version,
      '使用时间': code.usedAt ? dayjs(code.usedAt).format('YYYY-MM-DD HH:mm:ss') : '',
      '绑定测评ID': code.assessmentId || ''
    }));
    const wsAuthCodes = XLSX.utils.json_to_sheet(authCodeData);
    wsAuthCodes['!cols'] = [{ wch: 16 }, { wch: 12 }, { wch: 20 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsAuthCodes, '授权码使用记录');

    const filename = `user-${id}-data_${dayjs().format('YYYY-MM-DD_HH-mm-ss')}.xlsx`;
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    
    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: id,
      details: { format: 'excel', userId: id }
    });
    
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    
    res.send(buffer);
  } catch (error) {
    console.error('Export user data error:', error);
    res.status(500).json(formatResponse(500, '导出失败'));
  }
};

// 创建管理员（仅超级管理员可用）
exports.createAdmin = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { username, password, isSuperAdmin: newAdminIsSuperAdmin } = req.body;

    // 检查用户名是否已存在
    const existingAdmin = await Admin.findOne({ where: { username } });
    if (existingAdmin) {
      return res.status(400).json(formatResponse(400, '用户名已存在'));
    }

    // 创建新管理员
    const passwordHash = await hashPassword(password);
    const newAdmin = await Admin.create({
      username,
      passwordHash,
      isSuperAdmin: newAdminIsSuperAdmin || false,
      isActive: true
    });

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'CREATE_ADMIN',
      targetType: 'admin',
      targetId: newAdmin.id,
      details: { username, isSuperAdmin: newAdminIsSuperAdmin || false }
    });

    res.json(formatResponse(0, 'success', {
      id: newAdmin.id,
      username: newAdmin.username,
      isSuperAdmin: newAdmin.isSuperAdmin
    }));
  } catch (error) {
    console.error('Create admin error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 获取管理员列表（仅超级管理员可用）
exports.getAdmins = async (req, res) => {
  try {
    const admins = await Admin.findAll({
      attributes: ['id', 'username', 'isSuperAdmin', 'isActive', 'lastLoginAt', 'createdAt'],
      order: [[col('Admin.created_at'), 'DESC']]
    });

    res.json(formatResponse(0, 'success', admins.map(a => ({
      id: a.id,
      username: a.username,
      isSuperAdmin: a.isSuperAdmin,
      isActive: a.isActive,
      lastLoginAt: a.lastLoginAt,
      createdAt: a.createdAt
    }))));
  } catch (error) {
    console.error('Get admins error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 修改自己的密码（任何管理员）
exports.changeOwnPassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const { oldPassword, newPassword } = req.body;
    const admin = await Admin.findByPk(req.admin.adminId);

    if (!admin) {
      return res.status(404).json(formatResponse(404, '管理员不存在'));
    }

    const isValid = await verifyPassword(oldPassword, admin.passwordHash);
    if (!isValid) {
      return res.status(400).json(formatResponse(400, '原密码错误'));
    }

    const passwordHash = await hashPassword(newPassword);
    await admin.update({ passwordHash });

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'CHANGE_OWN_PASSWORD',
      targetType: 'admin',
      targetId: admin.id,
      details: { username: admin.username }
    });

    res.json(formatResponse(0, 'success'));
  } catch (error) {
    console.error('Change own password error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 删除管理员（仅超级管理员）
exports.deleteAdmin = async (req, res) => {
  try {
    const currentAdmin = await Admin.findByPk(req.admin.adminId);

    const adminId = parseInt(req.params.id);
    if (adminId === currentAdmin.id) {
      return res.status(400).json(formatResponse(400, '不能删除自己'));
    }

    const targetAdmin = await Admin.findByPk(adminId);
    if (!targetAdmin) {
      return res.status(404).json(formatResponse(404, '管理员不存在'));
    }

    if (targetAdmin.isSuperAdmin) {
      return res.status(400).json(formatResponse(400, '不能删除超级管理员'));
    }

    await targetAdmin.destroy();

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'DELETE_ADMIN',
      targetType: 'admin',
      targetId: adminId,
      details: { username: targetAdmin.username }
    });

    res.json(formatResponse(0, 'success'));
  } catch (error) {
    console.error('Delete admin error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};

// 修改其他管理员密码（仅超级管理员）
exports.changeAdminPassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json(formatResponse(400, '请求参数错误', { errors: errors.array() }));
    }

    const adminId = parseInt(req.params.id);
    const { newPassword } = req.body;

    const targetAdmin = await Admin.findByPk(adminId);
    if (!targetAdmin) {
      return res.status(404).json(formatResponse(404, '管理员不存在'));
    }

    const passwordHash = await hashPassword(newPassword);
    await targetAdmin.update({ passwordHash });

    await AuditLog.create({
      adminId: req.admin.adminId,
      action: 'CHANGE_ADMIN_PASSWORD',
      targetType: 'admin',
      targetId: adminId,
      details: { username: targetAdmin.username }
    });

    res.json(formatResponse(0, 'success'));
  } catch (error) {
    console.error('Change admin password error:', error);
    res.status(500).json(formatResponse(500, '服务器内部错误'));
  }
};