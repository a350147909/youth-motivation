// API集成测试 - Supertest路由→中间件→控制器

const express = require('express');
const request = require('supertest');


// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../models', () => ({
  User: {
    findOne: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn()
  },
  AuthCode: {
    findOne: jest.fn(),
    findAll: jest.fn(),
    create: jest.fn()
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
    authenticate: jest.fn(),
    sync: jest.fn()
  }
}));

jest.mock('../utils/helpers', () => ({
  formatResponse: jest.fn((code, message, data = null) => {
    const response = { code, message }
    if (data !== null) response.data = data
    return response
  })
}));

jest.mock('../utils/jwt', () => ({
  signVisitorToken: jest.fn(visitorId => visitorId),
  verifyVisitorToken: jest.fn()
}));

jest.mock('../services/scoringService', () => ({
  calculateChildResult: jest.fn(),
  calculateTeenResult: jest.fn(),
  calculateParentResult: jest.fn()
}));

jest.mock('../services/reportService', () => ({
  generateReport: jest.fn()
}));

jest.mock('../data/reports', () => ({
  getComboReport: jest.fn()
}));

jest.mock('../services/dataRetention', () => ({
  runRetentionCleanup: jest.fn()
}));

jest.mock('node-cron', () => ({
  schedule: jest.fn()
}));

jest.mock('../middleware/rateLimit', () => ({
  generalLimiter: (req, res, next) => next(),
  authCodeLimiter: (req, res, next) => next(),
  submitAssessmentLimiter: (req, res, next) => next(),
  dailyDeviceLimiter: (req, res, next) => next(),
  adminLoginLimiter: (req, res, next) => next(),
  tempIdIpLimiter: (req, res, next) => next(),
  checkDailyLimit: jest.fn().mockResolvedValue({ allowed: true, remaining: 99 })
}));

jest.mock('../config', () => ({
  port: 3000,
  env: 'test',
  database: {
    host: 'localhost',
    port: 3306,
    username: 'root',
    password: 'test',
    database: 'test_db',
    dialect: 'mysql',
    logging: false
  },
  jwt: {
    secret: 'test-jwt-secret-key-for-testing-only',
    accessExpiresIn: '2h',
    refreshExpiresIn: '7d'
  },
  rateLimit: {
    windowMs: 60000,
    max: 60,
    message: '操作过于频繁，请稍后再试'
  },
  assessment: {
    dailyLimit: 100,
    tempIdLimit: 10,
    ipLimit: 50,
    anonymousRetentionDays: 30
  },
  authCode: {
    length: 12,
    expiresInDays: null
  },
  cors: {
    origin: '*',
    credentials: true
  }
}));

// Import after mocks
const { User, AuthCode, Assessment, Question } = require('../models');
const {
  calculateChildResult,
  calculateTeenResult,
  calculateParentResult
} = require('../services/scoringService');
const { generateReport } = require('../services/reportService');
const { signVisitorToken, verifyVisitorToken } = require('../utils/jwt');
const { getComboReport } = require('../data/reports');

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/v1', require('../routes/assessment'));

  app.use((err, req, res, _next) => {
    res.status(500).json({ code: 500, message: '服务器内部错误' });
  });

  return app;
}

// ─── Test Data ────────────────────────────────────────────────────────────────

const MOCK_USER = { id: 1, visitorId: 'test-visitor-001', update: jest.fn() };
const MOCK_TOKEN = 'test-visitor-001';

const CHILD_ANSWERS = {
  q1: 'A', q2: 'B', q3: 'A', q4: 'B', q5: 'C',
  q6: 'A', q7: 'B', q8: 'A', q9: 'B', q10: 'A',
  q11: 'B', q12: 'A', q13: 'B', q14: 'A', q15: 'B'
};

const TEEN_ANSWERS = {
  q1: 'A', q2: 'B', q3: 'C', q4: 'A', q5: 'B',
  q6: 'C', q7: 'A', q8: 'B', q9: 'C', q10: 'A'
};

const PARENT_ANSWERS = {
  q1: 'A', q2: 'B', q3: 'A', q4: 'B', q5: 'A',
  q6: 'B', q7: 'A', q8: 'B'
};

// ─── Reset ────────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  User.findOne.mockResolvedValue(MOCK_USER);
  verifyVisitorToken.mockReturnValue(MOCK_USER.visitorId);
});

// ═══════════════════════════════════════════════════════════════════════════════
// 1. POST /api/v1/auth/device
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/v1/auth/device - 设备认证', () => {
  const app = createTestApp();

  test('成功注册新设备', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ id: 2, visitorId: 'new-device-001' });

    // Mock signVisitorToken to return a deterministic token
    signVisitorToken.mockReturnValue('mock-visitor-token-new-device-001');
    // Mock verifyVisitorToken to decode the token and return the expected visitorId
    verifyVisitorToken.mockReturnValue({ visitorId: 'new-device-001' });

    const res = await request(app)
      .post('/api/v1/auth/device')
      .send({ visitorId: 'new-device-001' })
      .expect('Content-Type', /json/)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(res.body.data.visitorToken).toBe('mock-visitor-token-new-device-001');
    expect(res.body.data.isNew).toBe(true);
  });

  test('已存在设备返回isNew=false', async () => {
    User.findOne.mockResolvedValue(MOCK_USER);
    MOCK_USER.update = jest.fn().mockResolvedValue(true);

    // Mock signVisitorToken to return a deterministic token
    signVisitorToken.mockReturnValue('mock-visitor-token-test-visitor-001');
    // Mock verifyVisitorToken to decode the token and return the expected visitorId
    verifyVisitorToken.mockReturnValue({ visitorId: 'test-visitor-001' });

    const res = await request(app)
      .post('/api/v1/auth/device')
      .send({ visitorId: 'test-visitor-001' })
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(res.body.data.isNew).toBe(false);
    expect(res.body.data.visitorToken).toBe('mock-visitor-token-test-visitor-001');
  });

  test('缺少visitorId返回400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/device')
      .send({})
      .expect(400);

    expect(res.body.code).toBe(400);
    expect(res.body.message).toContain('参数错误');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 2. GET /api/v1/questions/:version
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/questions/:version - 获取题目', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/questions/child')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token获取儿童版题目', async () => {
    Question.findAll.mockResolvedValue([
      { id: 1, questionNo: 1, content: '题1', options: ['A', 'B', 'C'], illustration: null }
    ]);

    const res = await request(app)
      .get('/api/v1/questions/child')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(res.body.data.version).toBe('child');
    expect(res.body.data.instruction).toBeDefined();
    expect(res.body.data.questions).toHaveLength(1);
  });

  test('有效token获取青少年版题目', async () => {
    Question.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/questions/teen')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(res.body.data.version).toBe('teen');
    expect(res.body.data.instruction).toContain('闯关游戏');
  });

  test('有效token获取家长版题目', async () => {
    Question.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/questions/parent')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(res.body.data.version).toBe('parent');
    expect(res.body.data.instruction).toContain('家长');
  });

  test('无效版本号返回400', async () => {
    const res = await request(app)
      .get('/api/v1/questions/invalid')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(400);

    expect(res.body.code).toBe(400);
  });

  test('无效token返回401', async () => {
    User.findOne.mockResolvedValue(null);

    const res = await request(app)
      .get('/api/v1/questions/child')
      .set('Authorization', 'Bearer nonexistent-token')
      .expect(401);

    expect(res.body.code).toBe(401);
    expect(res.body.message).toBe('无效的Token');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 3. POST /api/v1/assessments - 提交测评
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/v1/assessments - 提交测评', () => {
  const app = createTestApp();

  const mockAssessmentResult = {
    id: 10, userId: 1, version: 'child',
    typeResult: 'explorer', scores: { total: 42 }
  };

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .post('/api/v1/assessments')
      .send({ version: 'child', answers: CHILD_ANSWERS })
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('儿童版提交成功', async () => {
    Assessment.findOne.mockResolvedValue(null);
    calculateChildResult.mockReturnValue({ typeResult: 'explorer', scores: { total: 42 } });
    generateReport.mockReturnValue('儿童版报告内容');
    Assessment.create.mockResolvedValue(mockAssessmentResult);

    const res = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ version: 'child', answers: CHILD_ANSWERS })
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(calculateChildResult).toHaveBeenCalledWith(CHILD_ANSWERS);
  });

  test('青少年版提交成功', async () => {
    Assessment.findOne.mockResolvedValue(null);
    calculateTeenResult.mockReturnValue({ typeResult: 'achiever', scores: { total: 20 } });
    generateReport.mockReturnValue('青少年版报告');
    Assessment.create.mockResolvedValue({ id: 11, version: 'teen' });

    const res = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ version: 'teen', answers: TEEN_ANSWERS })
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(calculateTeenResult).toHaveBeenCalledWith(TEEN_ANSWERS);
  });

  test('家长版提交成功', async () => {
    Assessment.findOne.mockResolvedValue(null);
    calculateParentResult.mockReturnValue({ typeResult: 'supporter', scores: { total: 16 } });
    generateReport.mockReturnValue('家长版报告');
    Assessment.create.mockResolvedValue({ id: 12, version: 'parent' });

    const res = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ version: 'parent', answers: PARENT_ANSWERS })
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(calculateParentResult).toHaveBeenCalledWith(PARENT_ANSWERS);
  });

  test('无效version返回验证错误', async () => {
    const res = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ version: 'invalid', answers: {} })
      .expect(400);

    expect(res.body.code).toBe(400);
  });

  test('answers非对象返回验证错误', async () => {
    const res = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ version: 'child', answers: 'not-an-object' })
      .expect(400);

    expect(res.body.code).toBe(400);
  });

  test('缺少version返回验证错误', async () => {
    const res = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ answers: CHILD_ANSWERS })
      .expect(400);

    expect(res.body.code).toBe(400);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 4. GET /api/v1/assessments/history
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/assessments/history - 测评历史', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/assessments/history')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token返回历史记录', async () => {
    Assessment.findAll.mockResolvedValue([
      { id: 1, version: 'child', typeResult: 'explorer', createdAt: new Date() },
      { id: 2, version: 'teen', typeResult: 'achiever', createdAt: new Date() }
    ]);

    const res = await request(app)
      .get('/api/v1/assessments/history')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(Assessment.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: MOCK_USER.id })
      })
    );
  });

  test('无历史记录返回空数组', async () => {
    Assessment.findAll.mockResolvedValue([]);

    const res = await request(app)
      .get('/api/v1/assessments/history')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(res.body.data.assessments).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 5. GET /api/v1/assessments/:id
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/assessments/:id - 获取单个测评', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/assessments/1')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token获取自己的测评', async () => {
    const mockAssessment = {
      id: 1, userId: 1, version: 'child', score: 20, typeResult: 'explorer'
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const res = await request(app)
      .get('/api/v1/assessments/1')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(Assessment.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: '1', userId: MOCK_USER.id })
      })
    );
  });

  test('访问他人的测评返回404', async () => {
    Assessment.findOne.mockResolvedValue(null);

    await request(app)
      .get('/api/v1/assessments/999')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(404);

    expect(Assessment.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: MOCK_USER.id })
      })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 6. GET /api/v1/assessments/by-auth-code/:code
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/assessments/by-auth-code/:code - 通过授权码查询', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/assessments/by-auth-code/ABC123')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token+授权码返回测评', async () => {
    const mockAuthCode = {
      id: 1, code: 'EABC12345', assessmentId: 10, userId: MOCK_USER.id,
      status: 'used'
    };
    const mockAssessment = {
      id: 10, userId: 1, version: 'child', score: 20, typeResult: 'explorer'
    };
    AuthCode.findOne.mockResolvedValue(mockAuthCode);
    // Controller uses Assessment.findOne with include, not Assessment.findByPk
    Assessment.findOne.mockResolvedValue(mockAssessment);

    const res = await request(app)
      .get('/api/v1/assessments/by-auth-code/EABC12345')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(AuthCode.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ code: 'EABC12345' })
      })
    );
  });

  test('无效授权码返回错误', async () => {
    // Code 'NOCODE' (6 chars) fails validation (8-16 chars required)
    // Controller returns 400 at line 742-744

    const res = await request(app)
      .get('/api/v1/assessments/by-auth-code/NOCODE')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(400);

    expect(res.body.code).toBe(400);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 7. POST /api/v1/auth-codes/validate
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/v1/auth-codes/validate - 验证授权码', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .post('/api/v1/auth-codes/validate')
      .send({ code: 'EABC12345', assessmentId: 1 })
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('缺少code字段返回验证错误', async () => {
    const res = await request(app)
      .post('/api/v1/auth-codes/validate')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ assessmentId: 1 })
      .expect(400);

    expect(res.body.code).toBe(400);
  });

  test('缺少assessmentId返回验证错误', async () => {
    const res = await request(app)
      .post('/api/v1/auth-codes/validate')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ code: 'EABC12345' })
      .expect(400);

    expect(res.body.code).toBe(400);
  });

  test('有效授权码验证成功', async () => {
    const mockAssessment = { id: 10, userId: MOCK_USER.id, version: 'child', score: 20, typeResult: 'explorer' };
    const mockAuthCode = {
      id: 1, code: 'EABC12345', assessmentId: 10, userId: MOCK_USER.id,
      version: 'E', status: 'used',
      update: jest.fn()
    };
    Assessment.findOne.mockResolvedValue(mockAssessment);
    AuthCode.findOne.mockResolvedValue(mockAuthCode);

    const res = await request(app)
      .post('/api/v1/auth-codes/validate')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .send({ code: 'EABC12345', assessmentId: 10 })
      .expect(200);

    expect(res.body.code).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 8. GET /api/v1/assessments/:id/sibling
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/assessments/:id/sibling - 查询同设备另一版本', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/assessments/1/sibling')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token查询sibling', async () => {
    const mockAssessment = {
      id: 1, userId: MOCK_USER.id, version: 'child', score: 20, typeResult: 'explorer'
    };
    const mockSibling = {
      id: 2, userId: MOCK_USER.id, version: 'parent', score: 5, typeResult: 'supporter'
    };
    // User.findAll returns siblings by visitorId (controller queries siblings by visitorId)
    User.findAll.mockResolvedValue([MOCK_USER]);
    Assessment.findOne
      .mockResolvedValueOnce(mockAssessment)
      .mockResolvedValueOnce(mockSibling);

    const res = await request(app)
      .get('/api/v1/assessments/1/sibling')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    expect(Assessment.findOne).toHaveBeenNthCalledWith(1,
      expect.objectContaining({
        where: expect.objectContaining({ id: '1', userId: MOCK_USER.id })
      })
    );
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 9. GET /api/v1/assessments/:id/can-unlock-combo
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/assessments/:id/can-unlock-combo - 检查组合报告', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/assessments/1/can-unlock-combo')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('检查解锁状态', async () => {
    const mockAssessment = {
      id: 1, userId: MOCK_USER.id, version: 'child', score: 20, typeResult: 'explorer'
    };
    Assessment.findOne.mockResolvedValueOnce(mockAssessment);
    Assessment.findOne.mockResolvedValueOnce({ id: 2, version: 'parent', score: 5, typeResult: 'supporter' });

    const res = await request(app)
      .get('/api/v1/assessments/1/can-unlock-combo')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 10. GET /api/v1/assessments/:id/combo-report
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/assessments/:id/combo-report - 组合报告', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .get('/api/v1/assessments/1/combo-report')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token获取组合报告', async () => {
    const mockChild = { 
      id: 1, userId: MOCK_USER.id, version: 'child', score: 20, typeResult: 'explorer', authCodeId: 1,
      authCode: { id: 1, code: 'C-TEST123', version: 'C' },
      update: jest.fn().mockResolvedValue(true)
    };
    const mockParent = { 
      id: 2, userId: MOCK_USER.id, version: 'parent', score: 5, typeResult: 'supporter', authCodeId: 2,
      authCode: { id: 2, code: 'C-TEST456', version: 'C' },
      update: jest.fn().mockResolvedValue(true)
    };

    Assessment.findOne
      .mockResolvedValueOnce(mockChild)
      .mockResolvedValueOnce(mockParent);

    getComboReport.mockReturnValue({ title: '组合报告', child: {}, parent: {} });

    const res = await request(app)
      .get('/api/v1/assessments/1/combo-report')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 11. POST /api/v1/assessments/:id/share-image
// ═══════════════════════════════════════════════════════════════════════════════

describe('POST /api/v1/assessments/:id/share-image - 生成分享图', () => {
  const app = createTestApp();

  test('缺少auth header返回401', async () => {
    const res = await request(app)
      .post('/api/v1/assessments/1/share-image')
      .expect(401);

    expect(res.body.code).toBe(401);
  });

  test('有效token生成分享图', async () => {
    const mockAssessment = {
      id: 1, userId: MOCK_USER.id, version: 'child', score: 20, typeResult: 'explorer',
      scores: JSON.stringify({ total: 42 }),
      user: MOCK_USER
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const res = await request(app)
      .post('/api/v1/assessments/1/share-image')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(200);

    expect(res.body.code).toBe(0);
    // Controller calls Assessment.findByPk with include options
    expect(Assessment.findByPk).toHaveBeenCalledWith(
      '1',
      expect.objectContaining({
        include: expect.arrayContaining([
          expect.objectContaining({ model: User, as: 'user' }),
          expect.objectContaining({ model: AuthCode, as: 'authCode' })
        ])
      })
    );
  });

  test('访问其他用户评估返回403', async () => {
    const otherUser = { id: 99, visitorId: 'other-visitor-999' };
    const mockAssessment = {
      id: 2, userId: otherUser.id, version: 'child', score: 20, typeResult: 'explorer',
      scores: JSON.stringify({ total: 42 }),
      user: otherUser
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const res = await request(app)
      .post('/api/v1/assessments/2/share-image')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(403);

    expect(res.body.code).toBe(403);
    expect(res.body.message).toBe('无权访问该测评记录');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 12. Middleware Chain Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe('中间件链验证', () => {
  const app = createTestApp();

  test('无效路由返回404', async () => {
    const res = await request(app)
      .get('/api/v1/nonexistent')
      .expect(404);

    // Express default 404 returns plain text or JSON with message only
    // No code field in default 404 responses
    expect(res.status).toBe(404);
  });

  test('DB异常返回500', async () => {
    User.findOne.mockRejectedValue(new Error('DB connection lost'));

    const res = await request(app)
      .get('/api/v1/questions/child')
      .set('Authorization', `Bearer ${MOCK_TOKEN}`)
      .expect(500);

    expect(res.body.code).toBe(500);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// 13. Response Format Verification
// ═══════════════════════════════════════════════════════════════════════════════

describe('响应格式验证 - formatResponse', () => {
  const app = createTestApp();

  test('所有成功响应包含 code=0, message, data', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockResolvedValue({ id: 99, visitorId: 'fmt-test' });

    const res = await request(app)
      .post('/api/v1/auth/device')
      .send({ visitorId: 'fmt-test' })
      .expect(200);

    expect(res.body).toHaveProperty('code', 0);
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('data');
  });

  test('验证错误响应包含 code=400, message, data.errors', async () => {
    const res = await request(app)
      .post('/api/v1/auth/device')
      .send({})
      .expect(400);

    expect(res.body.code).toBe(400);
    expect(res.body.data).toHaveProperty('errors');
    expect(res.body.data.errors).toBeInstanceOf(Array);
  });

  test('auth错误响应包含 code=401 和中文message', async () => {
    const res = await request(app)
      .get('/api/v1/questions/child')
      .expect(401);

    expect(res.body.code).toBe(401);
    expect(res.body.message).toMatch(/未提供认证Token/);
  });
});
