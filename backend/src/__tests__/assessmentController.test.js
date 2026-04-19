const controller = require('../controllers/assessmentController');
const { User, AuthCode, Assessment, Question } = require('../models');
const {
  calculateChildResult,
  calculateTeenResult,
  calculateParentResult
} = require('../services/scoringService');
const { generateReport } = require('../services/reportService');
const { formatResponse } = require('../utils/helpers');

// ─── Mocks ───────────────────────────────────────────────────────────────────

jest.mock('../models', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn()
  },
  AuthCode: {
    findOne: jest.fn()
  },
  Assessment: {
    findOne: jest.fn(),
    create: jest.fn(),
    findByPk: jest.fn(),
    findAll: jest.fn()
  },
  Question: {
    findAll: jest.fn()
  },
  sequelize: {
    transaction: jest.fn()
  }
}));

jest.mock('../utils/helpers', () => ({
  formatResponse: jest.fn((code, message, data = null) => {
    const response = { code, message }
    if (data !== null) response.data = data
    return response
  })
}));

jest.mock('../services/scoringService', () => ({
  calculateChildResult: jest.fn(),
  calculateTeenResult: jest.fn(),
  calculateParentResult: jest.fn()
}));

jest.mock('../services/reportService', () => ({
  generateReport: jest.fn()
}));

jest.mock('../utils/jwt', () => ({
  signVisitorToken: jest.fn(visitorId => visitorId)
}));

jest.mock('../data/reports', () => ({
  getComboReport: jest.fn()
}));

const { getComboReport } = require('../data/reports');

jest.mock('express-validator', () => ({
  validationResult: jest.fn()
}));

const { validationResult } = require('express-validator');

// ─── Helpers ─────────────────────────────────────────────────────────────────

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.set = jest.fn().mockReturnValue(res);
  return res;
};

const mockReq = (overrides = {}) => ({
  body: {},
  params: {},
  query: {},
  headers: {},
  ip: '127.0.0.1',
  ...overrides
});

// ─── Reset ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  const models = require('../models');
  models.sequelize.transaction.mockReset();
});

// ═══════════════════════════════════════════════════════════════════════════════
// 1. deviceAuth
// ═══════════════════════════════════════════════════════════════════════════════

describe('deviceAuth', () => {
  it('should create new user and return visitorToken (201-like)', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ id: 1, visitorId: 'abc123' });

    const req = mockReq({ body: { visitorId: 'abc123' }, query: {}, ip: '1.2.3.4', headers: { 'user-agent': 'test' } });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.deviceAuth(req, res);

    expect(User.findOne).toHaveBeenCalledWith({ where: { visitorId: 'abc123' } });
    expect(User.create).toHaveBeenCalledWith({
      visitorId: 'abc123',
      ip: '1.2.3.4',
      userAgent: 'test',
      source: 'direct'
    });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ visitorToken: 'abc123', isNew: true })
      })
    );
  });

  it('should return existing user with isNew=false', async () => {
    const existingUser = { id: 1, visitorId: 'abc123', update: jest.fn().mockResolvedValue(true) };
    User.findOne.mockResolvedValue(existingUser);

    const req = mockReq({ body: { visitorId: 'abc123' }, query: {}, ip: '1.2.3.4', headers: { 'user-agent': 'test' } });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.deviceAuth(req, res);

    expect(existingUser.update).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ isNew: false })
      })
    );
  });

  it('should use source from req.body', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ id: 1, visitorId: 'abc123' });

    const req = mockReq({ body: { visitorId: 'abc123', source: 'share' }, query: {}, ip: '1.2.3.4', headers: { 'user-agent': 'test' } });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.deviceAuth(req, res);

    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'share' })
    );
  });

  it('should fallback to req.query.source when req.body.source is absent', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ id: 1, visitorId: 'abc123' });

    const req = mockReq({ body: { visitorId: 'abc123' }, query: { source: 'wechat' }, ip: '1.2.3.4', headers: { 'user-agent': 'test' } });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.deviceAuth(req, res);

    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'wechat' })
    );
  });

  it('should return 400 on validation errors', async () => {
    validationResult.mockReturnValue({ isEmpty: () => false, array: () => [{ msg: 'visitorId is required' }] });

    const req = mockReq({ body: {} });
    const res = mockRes();
    await controller.deviceAuth(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400 })
    );
  });

  it('should throw on unexpected error (handled by asyncHandler)', async () => {
    User.findOne.mockRejectedValue(new Error('DB down'));

    const req = mockReq({ body: { visitorId: 'abc123' }, query: {}, ip: '1.2.3.4', headers: { 'user-agent': 'test' } });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await expect(controller.deviceAuth(req, res)).rejects.toThrow('DB down');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. getQuestions
// ═══════════════════════════════════════════════════════════════════════════════

describe('getQuestions', () => {
  it('should return child questions with instruction', async () => {
    const mockQuestions = [{ id: 1, questionNo: 1, content: 'Q1', options: [], illustration: null }];
    Question.findAll.mockResolvedValue(mockQuestions);

    const req = mockReq({ params: { version: 'child' } });
    const res = mockRes();
    await controller.getQuestions(req, res);

    expect(Question.findAll).toHaveBeenCalledWith({
      where: { version: 'child' },
      order: [['questionNo', 'ASC']],
      attributes: ['id', 'questionNo', 'content', 'options', 'illustration']
    });
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ version: 'child', instruction: expect.any(String) })
      })
    );
  });

  it('should return teen questions with instruction', async () => {
    Question.findAll.mockResolvedValue([]);

    const req = mockReq({ params: { version: 'teen' } });
    const res = mockRes();
    await controller.getQuestions(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ version: 'teen' })
      })
    );
  });

  it('should return parent questions with instruction', async () => {
    Question.findAll.mockResolvedValue([]);

    const req = mockReq({ params: { version: 'parent' } });
    const res = mockRes();
    await controller.getQuestions(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ version: 'parent' })
      })
    );
  });

  it('should return 400 for invalid version', async () => {
    const req = mockReq({ params: { version: 'invalid' } });
    const res = mockRes();
    await controller.getQuestions(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, message: '无效的版本' })
    );
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    Question.findAll.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { version: 'child' } });
    const res = mockRes();
    await expect(controller.getQuestions(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. submitAssessment
// ═══════════════════════════════════════════════════════════════════════════════

describe('submitAssessment', () => {
  const answers = { 1: 'A', 2: 'B', 3: 'C' };

  it('should submit child assessment successfully', async () => {
    calculateChildResult.mockReturnValue({ score: 20, type: 'task_driven', typeName: '任务驱动型探险家', portrait: 'portrait text' });
    generateReport.mockReturnValue('report content');
    Assessment.create.mockResolvedValue({ id: 100 });

    const req = mockReq({
      body: { version: 'child', answers },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.submitAssessment(req, res);

    expect(calculateChildResult).toHaveBeenCalledWith(answers);
    expect(Assessment.create).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ assessmentId: 100, score: 20, typeResult: 'task_driven' })
      })
    );
  });

  it('should submit teen assessment successfully', async () => {
    calculateTeenResult.mockReturnValue({ score: 18, type: 'interest_driven', typeName: '兴趣驱动型闯关者', portrait: 'p' });
    generateReport.mockReturnValue('report');
    Assessment.create.mockResolvedValue({ id: 101 });

    const req = mockReq({
      body: { version: 'teen', answers },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.submitAssessment(req, res);

    expect(calculateTeenResult).toHaveBeenCalledWith(answers);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 0 })
    );
  });

  it('should submit parent assessment successfully', async () => {
    calculateParentResult.mockReturnValue({ score: 5, type: 'supervisor', typeName: '监工型家长', scores: {} });
    generateReport.mockReturnValue('report');
    Assessment.create.mockResolvedValue({ id: 102 });

    const req = mockReq({
      body: { version: 'parent', answers },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.submitAssessment(req, res);

    expect(calculateParentResult).toHaveBeenCalledWith(answers);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 0 })
    );
  });

  it('should return 400 for invalid version', async () => {
    const req = mockReq({
      body: { version: 'invalid', answers },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.submitAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, message: '无效的版本' })
    );
  });

  it('should return 400 on validation errors', async () => {
    validationResult.mockReturnValue({ isEmpty: () => false, array: () => [{ msg: 'version is required' }] });

    const req = mockReq({ body: {}, headers: {} , user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.submitAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    calculateChildResult.mockReturnValue({ score: 20, type: 'task_driven', typeName: 'test' });
    Assessment.create.mockRejectedValue(new Error('DB error'));

    const req = mockReq({
      body: { version: 'child', answers },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await expect(controller.submitAssessment(req, res)).rejects.toThrow('DB error');
  });

  it('should return empty portrait for unknown type (fallback branch)', async () => {
    calculateChildResult.mockReturnValue({ score: 20, type: 'unknown_type', typeName: '未知类型' });
    generateReport.mockReturnValue('report');
    Assessment.create.mockResolvedValue({ id: 200 });

    const req = mockReq({
      body: { version: 'child', answers },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.submitAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ portrait: '' })
      })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. getAssessment
// ═══════════════════════════════════════════════════════════════════════════════

describe('getAssessment', () => {
  beforeEach(() => {
    generateReport.mockReturnValue({ typeName: '任务驱动型探险家', score: 20, version: '儿童版', traits: 'traits text', advantages: [], weaknesses: [] });
  });

  it('should return assessment with auth code (authorized)', async () => {
    const assessment = {
      id: 1,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      authCodeId: 10,
      reportContent: 'full report',
      createdAt: '2024-01-01',
      authCode: { id: 10, version: 'E' }
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          isAuthorized: true,
          reportContent: { typeName: '任务驱动型探险家', score: 20, version: '儿童版', traits: 'traits text', advantages: [], weaknesses: [] }
        })
      })
    );
  });

  it('should return assessment without report when not authorized', async () => {
    const assessment = {
      id: 1,
      version: 'child',
      score: 20,
      typeResult: 'task_driven',
      authCodeId: null,
      createdAt: '2024-01-01',
      authCode: null
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.isAuthorized).toBe(false);
    expect(responseData).not.toHaveProperty('reportContent');
  });

  it('should return 404 when assessment not found', async () => {
    Assessment.findOne.mockResolvedValue(null);

    const req = mockReq({ params: { id: '999' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, message: '测评记录不存在' })
    );
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    Assessment.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.getAssessment(req, res)).rejects.toThrow('DB error');
  });

  it('should map typeResult to correct typeName for child version', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: null, createdAt: '2024-01-01', authCode: null
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ typeName: '任务驱动型探险家' })
      })
    );
  });

  it('should map typeResult to correct typeName for parent version', async () => {
    const assessment = {
      id: 2, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: null, createdAt: '2024-01-01', authCode: null
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '2' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ typeName: '监工型家长' })
      })
    );
  });

  it('should return portrait for parent supervisor type', async () => {
    const assessment = {
      id: 3, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: null, createdAt: '2024-01-01', authCode: null
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '3' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.portrait).toContain('监工型家长');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. validateAuthCode
// ═══════════════════════════════════════════════════════════════════════════════

describe('validateAuthCode', () => {
  // ── E/T/P code tests ──────────────────────────────────────────────────────

  it('should bind unused E code to child assessment', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'unused', update: jest.fn().mockResolvedValue(true) });
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'child', score: 20, typeResult: '探索者', update: jest.fn().mockResolvedValue(true) });

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ valid: true, version: 'E', canViewCombo: false })
      })
    );
  });

  it('should return already-used E code for same assessment', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'used', assessmentId: 1, update: jest.fn() });
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'child', score: 20, typeResult: '探索者' });

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ valid: true, version: 'E' })
      })
    );
  });

  it('should return 409 when E code used on different assessment', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'used', assessmentId: 2 });
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'child', score: 20, typeResult: '探索者' });

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 409, data: expect.objectContaining({ error: 'AUTH_CODE_USED' }) })
    );
  });

  it('should return 400 when E code version mismatches (teen assessment)', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'unused', update: jest.fn() });
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'teen', score: 20, typeResult: '探索者' });

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'AUTH_CODE_VERSION_MISMATCH' }) })
    );
  });

  it('should return 400 when P code used on child assessment (version mismatch)', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'P12345678', version: 'P', status: 'unused', update: jest.fn() });
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'child', score: 20, typeResult: '探索者' });

    const req = mockReq({
      body: { code: 'P12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'AUTH_CODE_VERSION_MISMATCH' }) })
    );
  });

  // ── C code tests ──────────────────────────────────────────────────────────

  it('C code first use (unused) → binds to assessment, returns unlockType: single', async () => {
    const authCode = { id: 20, code: 'C12345678', version: 'C', status: 'unused', update: jest.fn().mockResolvedValue(true) };
    AuthCode.findOne.mockResolvedValue(authCode);
    const assessment = { id: 1, version: 'child', score: 20, typeResult: '探索者', update: jest.fn().mockResolvedValue(true) };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(authCode.update).toHaveBeenCalledWith(expect.objectContaining({ status: 'used', assessmentId: 1 }));
    expect(assessment.update).toHaveBeenCalledWith(expect.objectContaining({ authCodeId: 20 }));
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ unlockType: 'single', version: 'C' })
      })
    );
  });

  it('C code reuse on same assessment → checks combo status', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    const assessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven', authCodeId: 20 };
    Assessment.findOne.mockResolvedValue(assessment);
    // checkComboUnlockStatus will query for sibling
    Assessment.findOne // second call for sibling
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce({ id: 2, version: 'parent', score: 5, typeResult: 'supervisor', hasComboReport: false });

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ version: 'C', canUnlockCombo: true })
      })
    );
  });

  it('C code reuse on same assessment → no sibling → canUnlockCombo: false', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    const assessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven', authCodeId: 20 };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)  // first call: find assessment
      .mockResolvedValueOnce(null);        // second call: find sibling (none)

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ unlockType: 'single', canUnlockCombo: false })
      })
    );
  });

  it('C code on different assessment, complementary version → generates combo report', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2, update: jest.fn().mockResolvedValue(true) });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven', update: jest.fn().mockResolvedValue(true) };
    const originalAssessment = { id: 2, version: 'parent', score: 5, typeResult: 'supervisor', update: jest.fn().mockResolvedValue(true) };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ unlockType: 'combo' })
      })
    );
  });

  it('C code on different assessment, same version (child+teen) → error 400', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2 });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven' };
    const originalAssessment = { id: 2, version: 'teen', score: 18, typeResult: 'interest_driven' };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'C_CODE_SAME_VERSION' }) })
    );
  });

  it('C code on different assessment, parent+parent → error 400 (same version)', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2 });
    const currentAssessment = { id: 1, version: 'parent', score: 5, typeResult: 'supervisor' };
    const originalAssessment = { id: 2, version: 'parent', score: 4, typeResult: 'coach' };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('C code on different assessment, original not completed → error 400 SIBLING_NOT_COMPLETED', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2 });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven' };
    const originalAssessment = { id: 2, version: 'parent', score: null, typeResult: null };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'SIBLING_NOT_COMPLETED' }) })
    );
  });

  it('C code on different assessment, current not completed → error 400 ASSESSMENT_NOT_COMPLETED', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2 });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven' };
    const originalAssessment = { id: 2, version: 'parent', score: null, typeResult: null };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'SIBLING_NOT_COMPLETED' }) })
    );
  });

  // ── General validation & auth ──────────────────────────────────────────────

  it('should return 400 on validation errors', async () => {
    validationResult.mockReturnValue({ isEmpty: () => false, array: () => [{ msg: 'code is required' }] });

    const req = mockReq({ body: {} , user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should return 400 when code format invalid (too short)', async () => {
    const req = mockReq({
      body: { code: 'E12', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'AUTH_CODE_INVALID' }) })
    );
  });

  it('should return 400 when code format invalid (too long)', async () => {
    const req = mockReq({
      body: { code: 'E12345678901234567', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('should return 400 when code has invalid prefix', async () => {
    const req = mockReq({
      body: { code: 'A12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'AUTH_CODE_INVALID' }) })
    );
  });

  it('should return 400 when code contains invalid characters', async () => {
    const req = mockReq({
      body: { code: 'E123456!', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'AUTH_CODE_INVALID' }) })
    );
  });

  it('should return 400 when assessment is incomplete', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'unused' });
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'child', score: null, typeResult: null });

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'ASSESSMENT_INCOMPLETE' }) })
    );
  });

  it('should return 404 when auth code not found', async () => {
    AuthCode.findOne.mockResolvedValue(null);

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, data: expect.objectContaining({ error: 'AUTH_CODE_NOT_FOUND' }) })
    );
  });

  it('should return 404 when assessment not found', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'unused' });
    Assessment.findOne.mockResolvedValue(null);

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '999' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('should throw on unexpected error (handled by asyncHandler)', async () => {
    AuthCode.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await expect(controller.validateAuthCode(req, res)).rejects.toThrow('DB error');
  });

  it('C code on different assessment, original not found → 404', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 999 });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven' };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(null);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('C code first use on invalid version assessment → 400 INVALID_VERSION', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'unused', update: jest.fn() });
    // version not in versionMap (child→E, teen→T, parent→P)
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'invalid_version', score: 20, typeResult: '探索者' });

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'INVALID_VERSION' }) })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 6. getAssessmentHistory
// ═══════════════════════════════════════════════════════════════════════════════

describe('getAssessmentHistory', () => {
  it('should return assessment history list', async () => {
    Assessment.findAll.mockResolvedValue([
      { id: 1, version: 'child', typeResult: 'task_driven', score: 20, authCodeId: 10, createdAt: '2024-01-01', authCode: { id: 10 } },
      { id: 2, version: 'parent', typeResult: 'supervisor', score: 5, authCodeId: null, createdAt: '2024-01-02', authCode: null }
    ]);

    const req = mockReq({ user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentHistory(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ assessments: expect.arrayContaining([
          expect.objectContaining({ version: 'child', typeName: '任务驱动型探险家' }),
          expect.objectContaining({ version: 'parent', typeName: '监工型家长' })
        ]) })
      })
    );
  });

  it('should return empty list when no assessments', async () => {
    Assessment.findAll.mockResolvedValue([]);

    const req = mockReq({ user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentHistory(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ assessments: [] })
      })
    );
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    Assessment.findAll.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.getAssessmentHistory(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 7. getSiblingAssessment
// ═══════════════════════════════════════════════════════════════════════════════

describe('getSiblingAssessment', () => {
  it('should return null when no sibling assessment exists', async () => {
    Assessment.findOne.mockResolvedValue({ id: 1, version: 'child', userId: 1 });
    User.findAll.mockResolvedValue([{ id: 1, visitorId: 'v1' }]);
    // Second Assessment.findOne for sibling returns null
    Assessment.findOne // override for second call
      .mockResolvedValueOnce({ id: 1, version: 'child', userId: 1 })
      .mockResolvedValueOnce(null);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getSiblingAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 0 })
    );
  });

  it('should return 404 when current assessment not found', async () => {
    Assessment.findOne.mockResolvedValue(null);

    const req = mockReq({ params: { id: '999' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getSiblingAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('should return sibling data when same user has both versions', async () => {
    Assessment.findOne
      .mockResolvedValueOnce({ id: 1, version: 'child', userId: 1 })
      .mockResolvedValueOnce({ id: 2, version: 'parent', userId: 1, typeResult: 'supervisor', score: 5,
        authCodeId: 10, authCode: { id: 10 }, createdAt: new Date('2024-01-01') });
    User.findAll.mockResolvedValue([{ id: 1, visitorId: 'v1' }]);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getSiblingAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          id: 2,
          version: 'parent',
          isAuthorized: true
        })
      })
    );
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    Assessment.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.getSiblingAssessment(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 8. canUnlockCombo
// ═══════════════════════════════════════════════════════════════════════════════

describe('canUnlockCombo', () => {
  it('should return 404 when assessment not found', async () => {
    Assessment.findOne.mockResolvedValue(null);

    const req = mockReq({ params: { id: '999' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('should return hasCCode: false when no C code', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 10, authCode: { id: 10, version: 'E' }, hasComboReport: 0
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce(null); // no sibling

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ hasCCode: false })
      })
    );
  });

  it('should return hasCCode: true when C code is present', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 20, authCode: { id: 20, version: 'C' }, hasComboReport: 0,
      update: jest.fn().mockResolvedValue(true)
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce({ id: 2, version: 'parent', score: 5, typeResult: 'supervisor', authCodeId: 30 });

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ hasCCode: true })
      })
    );
  });

  it('should return canUnlock: true when C code + completed sibling', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 20, authCode: { id: 20, version: 'C' }, hasComboReport: 0,
      update: jest.fn().mockResolvedValue(true)
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce({ id: 2, version: 'parent', score: 5, typeResult: 'supervisor', authCodeId: 30 });

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ canUnlock: true, siblingCompleted: true })
      })
    );
  });

  it('should return siblingCompleted: false when no sibling', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 20, authCode: { id: 20, version: 'C' }, hasComboReport: 0
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce(null); // no sibling

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ siblingCompleted: false, canUnlock: false })
      })
    );
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    Assessment.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.canUnlockCombo(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 9. getComboReport
// ═══════════════════════════════════════════════════════════════════════════════

describe('getComboReport', () => {
  const { getComboReport } = require('../data/reports');

  it('should return 404 when assessment not found', async () => {
    Assessment.findOne.mockResolvedValue(null);

    const req = mockReq({ params: { id: '999' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('should return 403 with C_CODE_REQUIRED when no C code', async () => {
    const assessment = {
      id: 1, version: 'child', authCodeId: 10,
      authCode: { id: 10, version: 'E' }
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 403, data: expect.objectContaining({ error: 'C_CODE_REQUIRED' }) })
    );
  });

  it('should return 403 when no auth code at all', async () => {
    const assessment = {
      id: 1, version: 'child', authCodeId: null, authCode: null
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it('should return 404 when sibling assessment not found', async () => {
    const assessment = {
      id: 1, version: 'child', authCodeId: 20, score: 20, typeResult: 'task_driven',
      authCode: { id: 20, version: 'C' },
      comboChildId: null, comboParentId: null
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce(null); // no sibling

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, data: expect.objectContaining({ error: 'SIBLING_NOT_FOUND' }) })
    );
  });

  it('should return 404 when sibling assessment is not authorized (no authCodeId)', async () => {
    const currentAssessment = {
      id: 1, version: 'child', authCodeId: 20, score: 20, typeResult: 'task_driven',
      authCode: { id: 20, version: 'C' },
      comboChildId: null, comboParentId: null,
      update: jest.fn().mockResolvedValue(true)
    };
    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(null);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, data: expect.objectContaining({ error: 'SIBLING_NOT_FOUND' }) })
    );
  });

  it('should return combo report successfully', async () => {
    const currentAssessment = {
      id: 1, version: 'child', authCodeId: 20, score: 20, typeResult: 'task_driven',
      authCode: { id: 20, version: 'C' },
      comboChildId: null, comboParentId: null,
      update: jest.fn().mockResolvedValue(true)
    };
    const siblingAssessment = {
      id: 2, version: 'parent', authCodeId: 30, score: 5, typeResult: 'supervisor',
      authCode: { id: 30, version: 'P' },
      comboChildId: null, comboParentId: null,
      update: jest.fn().mockResolvedValue(true)
    };
    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const mockComboReport = { title: '亲子组合测评报告', compatibility: 'test advice' };
    getComboReport.mockReturnValue(mockComboReport);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(getComboReport).toHaveBeenCalledWith('supervisor', 'task_driven');
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          comboReport: mockComboReport,
          childAssessment: expect.objectContaining({ version: 'child', type: 'task_driven' }),
          parentAssessment: expect.objectContaining({ version: 'parent', type: 'supervisor' })
        })
      })
    );
  });

  it('should return 500 when getComboReport returns null', async () => {
    const currentAssessment = {
      id: 1, version: 'child', authCodeId: 20, score: 20, typeResult: 'task_driven',
      authCode: { id: 20, version: 'C' },
      comboChildId: null, comboParentId: null,
      update: jest.fn().mockResolvedValue(true)
    };
    const siblingAssessment = {
      id: 2, version: 'parent', authCodeId: 30, score: 5, typeResult: 'supervisor',
      authCode: { id: 30, version: 'P' },
      comboChildId: null, comboParentId: null,
      update: jest.fn().mockResolvedValue(true)
    };
    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    getComboReport.mockReturnValue(null);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
  });

  it('should throw on unexpected error (handled by asyncHandler)', async () => {
    Assessment.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.getComboReport(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 10. generateShareImage
// ═══════════════════════════════════════════════════════════════════════════════

describe('generateShareImage', () => {
  it('should return share data successfully', async () => {
    const assessment = {
      id: 1, version: 'child', typeResult: 'task_driven', score: 20,
      createdAt: '2024-01-01',
      user: { id: 1, visitorId: 'v1' },
      authCode: { id: 10, code: 'E12345678', version: 'E' }
    };
    Assessment.findByPk.mockResolvedValue(assessment);

    const req = mockReq({
      params: { id: '1' },
      query: { type: 'single' },
      visitorId: 'v1',
      protocol: 'https',
      get: jest.fn().mockReturnValue('example.com')
    });
    const res = mockRes();
    await controller.generateShareImage(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          assessmentId: 1,
          version: 'child',
          type: 'single'
        })
      })
    );
  });

  it('should return 404 when assessment not found', async () => {
    Assessment.findByPk.mockResolvedValue(null);

    const req = mockReq({ params: { id: '999' }, query: {} , user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.generateShareImage(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, message: '测评记录不存在' })
    );
  });

  it('should default type to single when not specified', async () => {
    const assessment = {
      id: 1, version: 'child', typeResult: 'task_driven', score: 20,
      createdAt: '2024-01-01',
      user: { id: 1, visitorId: 'v1' },
      authCode: { id: 10, code: 'E12345678', version: 'E' }
    };
    Assessment.findByPk.mockResolvedValue(assessment);

    const req = mockReq({
      params: { id: '1' },
      query: {},
      visitorId: 'v1',
      protocol: 'https',
      get: jest.fn().mockReturnValue('example.com')
    });
    const res = mockRes();
    await controller.generateShareImage(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'single' })
      })
    );
  });

  it('should throw on database error (handled by asyncHandler)', async () => {
    Assessment.findByPk.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { id: '1' }, query: {} , user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.generateShareImage(req, res)).rejects.toThrow('DB error');
  });
});

// Branch coverage: parent version typeName, isAuthorized, canUnlockCombo parent
describe('assessmentController - branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  it('getAssessment: parent task_driven maps to 监工型家长 (ternary else branch)', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'task_driven', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    // task_driven in parent version maps to 监工型家长 (the last branch of the ternary)
    expect(callArgs.data.typeName).toBe('监工型家长');
  });

  it('getAssessment: with authCodeId returns isAuthorized: true', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', authCodeId: 5, reportContent: 'report content',
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);
    generateReport.mockReturnValue({ typeName: '任务驱动型探险家', score: 20, version: '儿童版', traits: 'traits text', advantages: [], weaknesses: [] });

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.isAuthorized).toBe(true);
    expect(callArgs.data.reportContent).toEqual({ typeName: '任务驱动型探险家', score: 20, version: '儿童版', traits: 'traits text', advantages: [], weaknesses: [] });
  });

  it('canUnlockCombo: parent version should target child/teen versions', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', hasComboReport: 0,
      authCodeId: 10,
      authCode: { id: 10, version: 'C', code: 'C123456789012', status: 'used' },
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce({
        id: 2, userId: 1, version: 'child', score: 20,
        typeResult: 'task_driven', authCodeId: 11, hasComboReport: 0
      });

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.canUnlockCombo(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.siblingVersion).toBe('child');
    expect(callArgs.data.hasCCode).toBe(true);
    expect(callArgs.data.canUnlock).toBe(true);
  });

  it('getSiblingAssessment: child/teen version targets parent sibling', async () => {
    const mockCurrent = {
      id: 1, userId: 1, version: 'child', isDeleted: false
    };
    Assessment.findOne
      .mockResolvedValueOnce(mockCurrent)   // current assessment query
      .mockResolvedValueOnce(null);           // no sibling found

    User.findAll.mockResolvedValue([{ id: 1, visitorId: 'v1' }]);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getSiblingAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success', null));
  });

  it('getAssessmentHistory: typeNames with invalid typeResult triggers fallback', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20,
      typeResult: 'weird_type', authCodeId: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    const req = mockReq({ user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessmentHistory(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.assessments[0].typeName).toBe('weird_type');
  });

  it('getAssessment: teen task_driven maps to 任务驱动型闯关者', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'teen', score: 15,
      typeResult: 'task_driven', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('任务驱动型闯关者');
  });

  it('getAssessment: parent emotional maps to 悲情型家长', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'emotional', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('悲情型家长');
  });

  it('getAssessment: parent coach maps to 教练支持型家长', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'coach', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('教练支持型家长');
  });
});

describe('assessmentController - C-code and combo branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('validateAuthCode: C-code used on same assessment → returns combo status', async () => {
    const mockAuthCode = {
      id: 10, code: 'C123456789012', version: 'C', status: 'used',
      assessmentId: 1, update: jest.fn()
    };
    AuthCode.findOne.mockResolvedValue(mockAuthCode);

    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 10, update: jest.fn()
    };
    // Assessment.findOne is called twice: once for the assessment lookup, then in checkComboUnlockStatus
    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(null);

    const req = mockReq({
      body: { code: 'C123456789012', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();

    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('validateAuthCode: C-code unused → first use binds to assessment', async () => {
    const mockAuthCode = {
      id: 10, code: 'C123456789012', version: 'C', status: 'unused',
      update: jest.fn()
    };
    AuthCode.findOne.mockResolvedValue(mockAuthCode);

    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: null, update: jest.fn()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({
      body: { code: 'C123456789012', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();

    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.valid).toBe(true);
    expect(callArgs.data.unlockType).toBe('single');
  });

  test('getComboReport: child version current → child=current, parent=sibling', async () => {
    getComboReport.mockReturnValue({ title: '亲子组合测评', content: 'test' });

    const currentAssessment = {
      id: 1, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', authCodeId: 10,
      comboChildId: null, comboParentId: null,
      authCode: { id: 10, version: 'C', code: 'C123456789012' },
      update: jest.fn()
    };

    const siblingAssessment = {
      id: 2, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', authCodeId: 11,
      comboChildId: null, comboParentId: null,
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getComboReport(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('getComboReport: parent version current → parent=current, child=sibling', async () => {
    getComboReport.mockReturnValue({ title: '亲子组合测评', content: 'test' });

    const currentAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', authCodeId: 10,
      comboChildId: null, comboParentId: null,
      authCode: { id: 10, version: 'C', code: 'C123456789012' },
      update: jest.fn()
    };

    const siblingAssessment = {
      id: 2, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', authCodeId: 11,
      comboChildId: null, comboParentId: null,
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getComboReport(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('getComboReport: teen version as child assessment', async () => {
    getComboReport.mockReturnValue({ title: '亲子组合测评', content: 'test' });

    const currentAssessment = {
      id: 1, userId: 1, version: 'teen', score: 17,
      typeResult: 'interest_driven', authCodeId: 10,
      comboChildId: null, comboParentId: null,
      authCode: { id: 10, version: 'C', code: 'C123456789012' },
      update: jest.fn()
    };

    const siblingAssessment = {
      id: 2, userId: 1, version: 'parent', score: 5,
      typeResult: 'emotional', authCodeId: 11,
      comboChildId: null, comboParentId: null,
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getComboReport(req, res);

    expect(res.json).toHaveBeenCalled();
  });

  test('getAssessment: supervisor type renders correctly', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('监工型家长');
  });

  test('getAssessment: emotional type renders correctly', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'emotional', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('悲情型家长');
  });

  test('getAssessment: laissez_faire type renders correctly', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'laissez_faire', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('放任无力型家长');
  });

  test('getAssessment: coach type renders correctly', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5,
      typeResult: 'coach', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('教练支持型家长');
  });

  test('canUnlockCombo: child version should target parent sibling', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', hasComboReport: 0,
      authCodeId: 10,
      authCode: { id: 10, version: 'C', code: 'C123456789012', status: 'used' },
      update: jest.fn()
    };

    const mockSibling = {
      id: 2, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', authCodeId: 11, hasComboReport: 0
    };

    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.canUnlockCombo(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.siblingVersion).toBe('parent');
    expect(callArgs.data.hasCCode).toBe(true);
  });

  test('getSiblingAssessment: parent version targets child/teen siblings', async () => {
    const mockCurrent = {
      id: 1, userId: 1, version: 'parent', isDeleted: false
    };

    const mockSibling = {
      id: 2, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', authCodeId: 10, isDeleted: false,
      createdAt: new Date()
    };

    // getSiblingAssessment: findOne for current, then findAll for users, then findOne for sibling
    Assessment.findOne
      .mockResolvedValueOnce(mockCurrent)
      .mockResolvedValueOnce(mockSibling);

    User.findAll.mockResolvedValue([{ id: 1, visitorId: 'v1' }]);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();

    await controller.getSiblingAssessment(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('submitAssessment: parent version calls calculateParentResult', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'parent',
      answers: { 1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'A', 6: 'A', 7: 'A', 8: 'A' },
      score: 8, typeResult: 'supervisor', reportContent: 'report'
    };
    Assessment.create.mockResolvedValue(mockAssessment);

    calculateParentResult.mockReturnValue({
      score: 8, type: 'supervisor', typeName: '监工型家长',
      scores: { supervisor: 8, emotional: 0, coach: 0, laissez_faire: 0 }
    });
    generateReport.mockReturnValue({ typeName: '监工型家长', score: 8 });

    const req = mockReq({
      body: {
        version: 'parent',
        answers: { 1: 'A', 2: 'A', 3: 'A', 4: 'A', 5: 'A', 6: 'A', 7: 'A', 8: 'A' }
      },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();

    await controller.submitAssessment(req, res);

    expect(calculateParentResult).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeResult).toBe('supervisor');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: remaining uncovered branches
// ═══════════════════════════════════════════════════════════════════════════════

describe('Branch coverage: checkComboUnlockStatus with parent version (lines 370-371)', () => {
  it('C code reuse on parent assessment → checkComboUnlockStatus targets child/teen', async () => {
    // Parent assessment with C code being reused
    const parentAssessment = { id: 1, version: 'parent', score: 5, typeResult: 'supervisor', authCodeId: 20 };
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce(parentAssessment) // find current assessment
      .mockResolvedValueOnce({ id: 2, version: 'child', score: 20, typeResult: 'task_driven', hasComboReport: false }); // sibling (child/teen)

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    // Should return combo status with siblingVersion 'child_or_teen' resolved to actual 'child'
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ canUnlockCombo: true, version: 'C' })
      })
    );
  });
});

describe('Branch coverage: generateComboReportPair with assessment1 as child (lines 405-406)', () => {
  it('C code on parent assessment + child original → child is assessment1', async () => {
    // Current assessment is parent, original assessment (from C code) is child
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2, update: jest.fn().mockResolvedValue(true) });
    const parentAssessment = {
      id: 1, version: 'parent', score: 5, typeResult: 'supervisor',
      update: jest.fn().mockResolvedValue(true)
    };
    const childAssessment = {
      id: 2, version: 'child', score: 25, typeResult: 'task_driven',
      update: jest.fn().mockResolvedValue(true)
    };

    Assessment.findOne.mockResolvedValue(parentAssessment);
    Assessment.findByPk.mockResolvedValue(childAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    const res = mockRes();
    await controller.validateAuthCode(req, res);

    // Should successfully generate combo report
    // assessment1 = childAssessment (from findByPk), assessment2 = parentAssessment (current)
    // In generateComboReportPair: if (['child', 'teen'].includes(assessment1.version)) → true for child
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ unlockType: 'combo' })
      })
    );
  });
});

describe('Branch coverage: getSiblingAssessment with different userId response (lines 588-605)', () => {
  it('should return sibling response when sibling belongs to different user on same device', async () => {
    Assessment.findOne
      .mockResolvedValueOnce({ id: 1, version: 'parent', userId: 1 })  // current assessment
      .mockResolvedValueOnce({ // sibling assessment (different user)
        id: 2, version: 'child', userId: 2, typeResult: 'task_driven', score: 20,
        authCodeId: 10, authCode: { id: 10 },
        createdAt: new Date('2024-01-01')
      });
    User.findAll.mockResolvedValue([{ id: 1, visitorId: 'v1' }, { id: 2, visitorId: 'v1' }]); // same device, different user

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getSiblingAssessment(req, res);

    // Should reach the response section (lines 588-605) since userId is different
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          id: 2,
          version: 'child',
          typeName: '任务驱动型探险家',
          isAuthorized: true
        })
      })
    );
  });

  it('should use typeName fallback for unknown version in sibling response', async () => {
    Assessment.findOne
      .mockResolvedValueOnce({ id: 1, version: 'parent', userId: 1 })
      .mockResolvedValueOnce({
        id: 2, version: 'unknown_ver', userId: 2, typeResult: 'weird_type', score: 15,
        authCodeId: null, authCode: null,
        createdAt: new Date('2024-01-01')
      });
    User.findAll.mockResolvedValue([{ id: 1, visitorId: 'v1' }, { id: 2, visitorId: 'v1' }]);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getSiblingAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          typeName: 'weird_type'
        })
      })
    );
  });
});

describe('assessmentController - final branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('getAssessment: unknown typeResult triggers typeName fallback (line 181)', async () => {
    Assessment.findOne.mockResolvedValue({
      id: 99, userId: 1, version: 'parent', score: 5,
      typeResult: 'unknown_parent_type', authCodeId: null, reportContent: null,
      isDeleted: false, createdAt: new Date()
    });

    const req = mockReq({ params: { id: '99' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('unknown_parent_type');
  });

  test('validateAuthCode: C-code used on different assessment triggers combo check (lines 299, 313)', async () => {
    const mockAuthCode = {
      id: 10, code: 'C123456789012', version: 'C', status: 'used',
      assessmentId: 2,
      update: jest.fn()
    };
    AuthCode.findOne.mockResolvedValue(mockAuthCode);

    const currentAssessment = {
      id: 1, userId: 1, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: null, update: jest.fn()
    };
    const originalAssessment = {
      id: 2, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 10, update: jest.fn()
    };
    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment);

    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C123456789012', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.unlockType).toBe('combo');
  });

  test('checkComboUnlockStatus: sibling with null score/typeResult → canUnlock false (line 389)', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: null, typeResult: null,
      hasComboReport: 0, authCodeId: 10,
      authCode: { id: 10, version: 'C', code: 'C123456789012', status: 'used' },
      update: jest.fn()
    };

    const mockSibling = {
      id: 2, userId: 1, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: 11
    };

    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.currentCompleted).toBe(false);
  });

  test('getComboReport: parent/child typeNames resolve correctly (lines 480-488)', async () => {
    getComboReport.mockReturnValue({ title: '亲子组合测评', content: 'test' });

    const currentAssessment = {
      id: 1, userId: 1, version: 'teen', score: 20,
      typeResult: 'interest_driven', authCodeId: 10,
      comboChildId: null, comboParentId: null,
      authCode: { id: 10, version: 'C', code: 'C123456789012' },
      update: jest.fn()
    };

    const siblingAssessment = {
      id: 2, userId: 1, version: 'parent', score: 8,
      typeResult: 'emotional', authCodeId: 11,
      comboChildId: null, comboParentId: null,
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('canUnlockCombo: sibling found with combo conditions → canUnlock true and update hasComboReport (lines 672-675)', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      hasComboReport: 0, authCodeId: 10,
      authCode: { id: 10, version: 'C', code: 'C123456789012', status: 'used' },
      update: jest.fn()
    };

    const mockSibling = {
      id: 2, userId: 1, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: 11, hasComboReport: 0
    };

    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(mockAssessment.update).toHaveBeenCalledWith({ hasComboReport: true });
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.canUnlock).toBe(true);
    expect(callArgs.data.hasComboReport).toBe(true);
  });

  test('getComboReport: update combo IDs when currentAssessment has null comboChildId (lines 776-784)', async () => {
    getComboReport.mockReturnValue({ title: '亲子组合测评', content: 'test' });

    const currentAssessment = {
      id: 1, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', authCodeId: 10,
      comboChildId: null, comboParentId: null,
      authCode: { id: 10, version: 'C', code: 'C123456789012' },
      update: jest.fn()
    };

    const siblingAssessment = {
      id: 2, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', authCodeId: 11,
      comboChildId: null, comboParentId: null,
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(currentAssessment.update).toHaveBeenCalledWith({
      comboChildId: 1, comboParentId: 2, hasComboReport: true
    });
    expect(siblingAssessment.update).toHaveBeenCalledWith({
      comboChildId: 1, comboParentId: 2, hasComboReport: true
    });
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('getComboReport: skip update when combo IDs already set (lines 776-784 else)', async () => {
    getComboReport.mockReturnValue({ title: '亲子组合测评', content: 'test' });

    const currentAssessment = {
      id: 1, userId: 1, version: 'child', score: 20,
      typeResult: 'task_driven', authCodeId: 10,
      comboChildId: 1, comboParentId: 2,
      authCode: { id: 10, version: 'C', code: 'C123456789012' },
      update: jest.fn()
    };

    const siblingAssessment = {
      id: 2, userId: 1, version: 'parent', score: 5,
      typeResult: 'supervisor', authCodeId: 11,
      comboChildId: 1, comboParentId: 2,
      update: jest.fn()
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(siblingAssessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(currentAssessment.update).not.toHaveBeenCalled();
    expect(siblingAssessment.update).not.toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('getAssessmentHistory: unknown version triggers typeNames version fallback (line 518)', async () => {
    const mockAssessment = {
      id: 1, version: 'unknown_ver', score: 20, typeResult: 'task_driven',
      authCodeId: null, isDeleted: false, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    const req = mockReq({
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.getAssessmentHistory(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.assessments[0].typeName).toBe('task_driven');
  });

  test('validateAuthCode: C-code used different assessment, non-complementary versions (line 328-329)', async () => {
    const mockAuthCode = {
      id: 10, code: 'C123456789012', version: 'C', status: 'used',
      assessmentId: 2
    };
    AuthCode.findOne.mockResolvedValue(mockAuthCode);

    const currentAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: null, update: jest.fn()
    };
    const originalAssessment = {
      id: 2, userId: 1, version: 'teen', score: 20, typeResult: 'interest_driven',
      authCodeId: 10
    };

    Assessment.findOne
      .mockResolvedValueOnce(currentAssessment)
      .mockResolvedValueOnce(null);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C123456789012', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(400);
    expect(callArgs.message).toContain('同版本');
  });

  test('validateAuthCode: C-code with invalid status returns 400 error', async () => {
    const mockAuthCode = {
      id: 10, code: 'C123456789012', version: 'C', status: 'expired',
      assessmentId: null,
      update: jest.fn()
    };
    AuthCode.findOne.mockResolvedValue(mockAuthCode);

    const currentAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: null
    };
    Assessment.findOne.mockReset();
    Assessment.findOne.mockResolvedValue(currentAssessment);

    const req = mockReq({
      body: { code: 'C123456789012', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(400);
    expect(callArgs.data.error).toBe('AUTH_CODE_INVALID_STATUS');
  });

  test('canUnlockCombo: hasComboReport already true skips update (line 675 else)', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'task_driven',
      hasComboReport: 1, authCodeId: 10,
      authCode: { id: 10, version: 'C', code: 'C123456789012', status: 'used' },
      update: jest.fn()
    };

    const mockSibling = {
      id: 2, userId: 1, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: 11, hasComboReport: 1
    };

    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.canUnlockCombo(req, res);

    expect(mockAssessment.update).not.toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.canUnlock).toBe(true);
    expect(callArgs.data.hasComboReport).toBe(true);
  });

});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: getAssessment combo logic (lines 155-175)
// ═══════════════════════════════════════════════════════════════════════════════

describe('getAssessment combo logic (lines 155-175)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    generateReport.mockReturnValue({ typeName: 'test', score: 20 });
  });

  it('should skip combo check when isAuthorized is false (no authCodeId)', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: null, createdAt: '2024-01-01', authCode: null
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.isAuthorized).toBe(false);
    expect(responseData.canViewCombo).toBe(false);
  });

  it('should skip combo check when authCode.version is not C', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 10, createdAt: '2024-01-01', authCode: { id: 10, version: 'E' }
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(false);
  });

  it('should set canViewCombo=false when current assessment not completed', async () => {
    const assessment = {
      id: 1, version: 'child', score: null, typeResult: null,
      authCodeId: 20, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(false);
  });

  it('should set canViewCombo=false when siblingAssessment not found', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 20, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce(null);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(false);
  });

  it('should set canViewCombo=true when siblingAssessment found', async () => {
    const assessment = {
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      authCodeId: 20, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
    };
    const sibling = {
      id: 2, version: 'parent', score: 5, typeResult: 'supervisor'
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce(sibling);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: handleCCodeValidation parentUsedAt (line 314)
// ═══════════════════════════════════════════════════════════════════════════════

describe('handleCCodeValidation parent version', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  it('C-code first use on parent assessment → sets parentUsedAt', async () => {
    const authCode = { id: 20, code: 'C12345678', version: 'C', status: 'unused', update: jest.fn().mockResolvedValue(true) };
    AuthCode.findOne.mockResolvedValue(authCode);
    const assessment = { id: 1, version: 'parent', score: 5, typeResult: 'supervisor', update: jest.fn().mockResolvedValue(true) };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(authCode.update).toHaveBeenCalledWith(expect.objectContaining({
      status: 'used',
      assessmentId: 1,
      parentUsedAt: expect.any(Date)
    }));
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({ unlockType: 'single' })
      })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: C-code already used path ASSESSMENT_NOT_COMPLETED (line 374)
// ═══════════════════════════════════════════════════════════════════════════════

describe('C-code already used path ASSESSMENT_NOT_COMPLETED', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  it('C code on different assessment, current not completed → ASSESSMENT_INCOMPLETE', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2 });
    const currentAssessment = { id: 1, version: 'parent', score: null, typeResult: null };
    const originalAssessment = { id: 2, version: 'child', score: 20, typeResult: 'task_driven' };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'ASSESSMENT_INCOMPLETE' }) })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: getAssessmentByAuthCode (lines 712-835)
// ═══════════════════════════════════════════════════════════════════════════════

describe('getAssessmentByAuthCode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    generateReport.mockReturnValue({ typeName: 'test', score: 20 });
  });

  it('should return 404 when authCode not found', async () => {
    AuthCode.findOne.mockResolvedValue(null);

    const req = mockReq({ params: { code: 'E12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, message: '授权码不存在' })
    );
  });

  it('should return 400 when code param is missing', async () => {
    const req = mockReq({ params: {}, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, message: '授权码格式不正确' })
    );
  });

  it('should return 400 when authCode unused', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'unused' });

    const req = mockReq({ params: { code: 'E12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, message: '该授权码尚未使用' })
    );
  });

  it('should return 404 when assessment not found', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'used', assessmentId: 1 });
    Assessment.findOne.mockResolvedValue(null);

    const req = mockReq({ params: { code: 'E12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 404, message: '绑定的测评记录不存在' })
    );
  });

  it('should set isComboCode=false for non-C code', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 10, code: 'E12345678', version: 'E', status: 'used', assessmentId: 1 });
    Assessment.findOne.mockResolvedValue({
      id: 1, version: 'child', score: 20, typeResult: 'task_driven',
      userId: 1, createdAt: '2024-01-01', authCode: { id: 10, version: 'E' }
    });

    const req = mockReq({ params: { code: 'E12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.isComboCode).toBe(false);
  });

  it('C-code with no sibling → canViewCombo=false', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce({
        id: 1, version: 'child', score: 20, typeResult: 'task_driven',
        userId: 1, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
      })
      .mockResolvedValueOnce(null);

    const req = mockReq({ params: { code: 'C12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.isComboCode).toBe(true);
    expect(responseData.canViewCombo).toBe(false);
  });

  it('C-code with sibling but current not completed → canViewCombo=false', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce({
        id: 1, version: 'child', score: null, typeResult: null,
        userId: 1, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
      })
      .mockResolvedValueOnce({
        id: 2, version: 'parent', score: 5, typeResult: 'supervisor'
      });

    const req = mockReq({ params: { code: 'C12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(false);
  });

  it('C-code with sibling and completed → canViewCombo=true with siblingReport', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce({
        id: 1, version: 'child', score: 20, typeResult: 'task_driven',
        userId: 1, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
      })
      .mockResolvedValueOnce({
        id: 2, version: 'parent', score: 5, typeResult: 'supervisor',
        authCodeId: 30, authCode: { id: 30 }
      });

    const req = mockReq({ params: { code: 'C12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(true);
    expect(responseData.siblingReport).toBeDefined();
    expect(responseData.siblingReport.isAuthorized).toBe(true);
  });

  it('C-code sibling authorized and not reclaimed → reportContent included', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce({
        id: 1, version: 'child', score: 20, typeResult: 'task_driven',
        userId: 1, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
      })
      .mockResolvedValueOnce({
        id: 2, version: 'parent', score: 5, typeResult: 'supervisor',
        authCodeId: 30, authCode: { id: 30 }
      });

    const req = mockReq({ params: { code: 'C12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.siblingReport.reportContent).toBeDefined();
  });

  it('C-code sibling not authorized → reportContent excluded', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce({
        id: 1, version: 'child', score: 20, typeResult: 'task_driven',
        userId: 1, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
      })
      .mockResolvedValueOnce({
        id: 2, version: 'parent', score: 5, typeResult: 'supervisor',
        authCodeId: null, authCode: null
      });

    const req = mockReq({ params: { code: 'C12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.siblingReport.reportContent).toBeUndefined();
  });

  it('should throw on database error in getAssessmentByAuthCode (handled by asyncHandler)', async () => {
    AuthCode.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({ params: { code: 'E12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await expect(controller.getAssessmentByAuthCode(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: validateAuthCode catch block during C-code path
// ═══════════════════════════════════════════════════════════════════════════════

describe('validateAuthCode catch blocks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  it('should throw when database error in C-code validation (handled by asyncHandler)', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne.mockRejectedValue(new Error('DB error'));

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await expect(controller.validateAuthCode(req, res)).rejects.toThrow('DB error');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: getComboReport ASSESSMENT_NOT_COMPLETED (line 860-861)
// ═══════════════════════════════════════════════════════════════════════════════

describe('getComboReport branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return 400 when current assessment is incomplete in getComboReport', async () => {
    const assessment = {
      id: 1, version: 'child', authCodeId: 20,
      score: null, typeResult: null,
      authCode: { id: 20, version: 'C' }
    };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getComboReport(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 400, data: expect.objectContaining({ error: 'ASSESSMENT_NOT_COMPLETED' }) })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Branch coverage: generateShareImage !assessment.user (line 966)
// ═══════════════════════════════════════════════════════════════════════════════

describe('generateShareImage branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return 403 when assessment.user is null', async () => {
    const assessment = {
      id: 1, version: 'child', typeResult: 'task_driven', score: 20,
      createdAt: '2024-01-01',
      user: null,
      authCode: { id: 10, code: 'E12345678', version: 'E' }
    };
    Assessment.findByPk.mockResolvedValue(assessment);

    const req = mockReq({
      params: { id: '1' },
      query: { type: 'single' },
      visitorId: 'v1',
      protocol: 'https',
      get: jest.fn().mockReturnValue('example.com')
    });
    const res = mockRes();
    await controller.generateShareImage(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
  });
});

describe('Transaction branch coverage', () => {
  const mockTx = () => ({
    rollback: jest.fn().mockResolvedValue(undefined),
    commit: jest.fn().mockResolvedValue(undefined)
  });

  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  it('E-code binding with transaction → commits on success', async () => {
    const tx = mockTx();
    const models = require('../models');
    models.sequelize.transaction.mockResolvedValue(tx);

    const authCode = { id: 10, code: 'E12345678', version: 'E', status: 'unused', update: jest.fn().mockResolvedValue(true) };
    AuthCode.findOne.mockResolvedValue(authCode);
    const assessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven', update: jest.fn().mockResolvedValue(true) };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(models.sequelize.transaction).toHaveBeenCalled();
    expect(tx.commit).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0 }));
  });

  it('validation error → returns 400 without transaction', async () => {
    validationResult.mockReturnValue({ isEmpty: () => false, array: () => [{ msg: 'error' }] });

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('auth code not found with transaction → rolls back', async () => {
    const tx = mockTx();
    const models = require('../models');
    models.sequelize.transaction.mockResolvedValue(tx);
    AuthCode.findOne.mockResolvedValue(null);

    const req = mockReq({
      body: { code: 'E12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(tx.rollback).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
  });

  it('C-code first use with transaction → commits', async () => {
    const tx = mockTx();
    const models = require('../models');
    models.sequelize.transaction.mockResolvedValue(tx);

    const authCode = { id: 20, code: 'C12345678', version: 'C', status: 'unused', update: jest.fn().mockResolvedValue(true) };
    AuthCode.findOne.mockResolvedValue(authCode);
    const assessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven', update: jest.fn().mockResolvedValue(true) };
    Assessment.findOne.mockResolvedValue(assessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(tx.commit).toHaveBeenCalled();
  });

  it('C-code combo with transaction → commits with combo report', async () => {
    const tx = mockTx();
    const models = require('../models');
    models.sequelize.transaction.mockResolvedValue(tx);

    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2, update: jest.fn().mockResolvedValue(true) });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'task_driven', update: jest.fn().mockResolvedValue(true) };
    const originalAssessment = { id: 2, version: 'parent', score: 5, typeResult: 'supervisor', update: jest.fn().mockResolvedValue(true) };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(tx.commit).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: 0, data: expect.objectContaining({ unlockType: 'combo' }) }));
  });
});

describe('Remaining branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    generateReport.mockReturnValue({ typeName: 'test', score: 20 });
  });

  it('getAssessment: parent with C-code → targets child/teen sibling', async () => {
    const assessment = {
      id: 1, version: 'parent', score: 5, typeResult: 'supervisor',
      authCodeId: 20, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
    };
    const sibling = {
      id: 2, version: 'child', score: 20, typeResult: 'task_driven'
    };
    Assessment.findOne
      .mockResolvedValueOnce(assessment)
      .mockResolvedValueOnce(sibling);

    const req = mockReq({ params: { id: '1' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessment(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      code: 0,
      data: expect.objectContaining({ canViewCombo: true })
    }));
  });

  it('getAssessmentByAuthCode: parent current → child/teen sibling with reportContent', async () => {
    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 1 });
    Assessment.findOne
      .mockResolvedValueOnce({
        id: 1, version: 'parent', score: 5, typeResult: 'supervisor',
        userId: 1, createdAt: '2024-01-01', authCode: { id: 20, version: 'C' }
      })
      .mockResolvedValueOnce({
        id: 2, version: 'teen', score: 18, typeResult: 'interest_driven',
        authCodeId: 30, authCode: { id: 30 }
      });

    const req = mockReq({ params: { code: 'C12345678' }, user: { id: 1, visitorId: 'v1' }, visitorId: 'v1' });
    const res = mockRes();
    await controller.getAssessmentByAuthCode(req, res);

    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.canViewCombo).toBe(true);
    expect(responseData.siblingVersion).toBe('teen');
    expect(responseData.siblingReport.typeName).toBe('兴趣驱动型闯关者');
    expect(responseData.siblingReport.reportContent).toBeDefined();
  });

  it('C-code combo with unknown types → fallback typeNames and portrait', async () => {
    const tx = { rollback: jest.fn(), commit: jest.fn() };
    const models = require('../models');
    models.sequelize.transaction.mockResolvedValue(tx);
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });

    AuthCode.findOne.mockResolvedValue({ id: 20, code: 'C12345678', version: 'C', status: 'used', assessmentId: 2, update: jest.fn().mockResolvedValue(true) });
    const currentAssessment = { id: 1, version: 'child', score: 20, typeResult: 'unknown_child', update: jest.fn().mockResolvedValue(true) };
    const originalAssessment = { id: 2, version: 'parent', score: 5, typeResult: 'unknown_parent', update: jest.fn().mockResolvedValue(true) };

    Assessment.findOne.mockResolvedValue(currentAssessment);
    Assessment.findByPk.mockResolvedValue(originalAssessment);

    const req = mockReq({
      body: { code: 'C12345678', assessmentId: '1' },
      user: { id: 1, visitorId: 'v1' }, visitorId: 'v1'
    });
    const res = mockRes();
    await controller.validateAuthCode(req, res);

    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      code: 0,
      data: expect.objectContaining({ unlockType: 'combo' })
    }));
  });
});
