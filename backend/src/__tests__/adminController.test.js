const { validationResult } = require('express-validator');
const { Admin, AuditLog, User, Assessment, AuthCode } = require('../models');
const { col, Op } = require('sequelize');
const { generateTokens, verifyPassword, hashPassword, formatResponse, generateAuthCode } = require('../utils/helpers');

// Mock express-validator
jest.mock('express-validator', () => ({
  validationResult: jest.fn()
}));

// Mock models
jest.mock('../models', () => ({
  Admin: {
    findOne: jest.fn(),
    findByPk: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn()
  },
  AuditLog: {
    create: jest.fn()
  },
  User: {
    findAll: jest.fn(),
    findByPk: jest.fn(),
    count: jest.fn(),
    findAndCountAll: jest.fn()
  },
  Assessment: {
    count: jest.fn(),
    findAll: jest.fn(),
    findByPk: jest.fn(),
    findAndCountAll: jest.fn(),
    sequelize: {
      fn: jest.fn((fnName, col) => ({ fnName, col })),
      col: jest.fn((colName) => colName)
    }
  },
  AuthCode: {
    findOne: jest.fn(),
    create: jest.fn(),
    findAll: jest.fn(),
    findAndCountAll: jest.fn(),
    findByPk: jest.fn(),
    sequelize: {
      fn: jest.fn((fnName, col) => ({ fnName, col })),
      col: jest.fn((colName) => colName)
    }
  }
}));

// Mock helpers
jest.mock('../utils/helpers', () => ({
  generateTokens: jest.fn(),
  verifyPassword: jest.fn(),
  hashPassword: jest.fn(),
  formatResponse: jest.fn((code, message, data) => {
    const r = { code, message };
    if (data !== null && data !== undefined) r.data = data;
    return r;
  }),
  generateAuthCode: jest.fn(),
  generateReport: jest.fn()
}));

// Import controller AFTER mocks
const adminController = require('../controllers/adminController');

// Helper to create mock req/res/next
function createMockReq(overrides = {}) {
  return {
    body: {},
    query: {},
    params: {},
    admin: { adminId: 1, username: 'admin' },
    ...overrides
  };
}

function createMockRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.setHeader = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  return res;
}

beforeEach(() => {
  jest.clearAllMocks();
  // Default: validationResult returns no errors
  validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
});

// ============================================================
// login
// ============================================================
describe('adminController.login', () => {
  test('成功登录 - 返回accessToken和refreshToken', async () => {
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      lockedUntil: null,
      loginAttempts: 0,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(true);
    generateTokens.mockReturnValue({
      accessToken: 'access_token_123',
      refreshToken: 'refresh_token_456'
    });
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ body: { username: 'admin', password: 'admin123' }, ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(Admin.findOne).toHaveBeenCalledWith({ where: { username: 'admin', isActive: 1 } });
    expect(verifyPassword).toHaveBeenCalledWith('admin123', 'hashed_password');
    expect(mockAdmin.update).toHaveBeenCalledWith({
      lastLoginAt: expect.any(Date), loginAttempts: 0, lockedUntil: null
    });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGIN',
      targetType: 'admin',
      targetId: '1',
      details: { method: 'password' },
      ip: '127.0.0.1'
    });
    expect(generateTokens).toHaveBeenCalledWith({ adminId: 1, username: 'admin', isSuperAdmin: undefined });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success', {
      id: 1,
      accessToken: 'access_token_123',
      refreshToken: 'refresh_token_456',
      expiresIn: 7200,
      isSuperAdmin: undefined
    }));
  });

  test('用户名不存在 - 返回401', async () => {
    Admin.findOne.mockResolvedValue(null);

    const req = createMockReq({ body: { username: 'nonexistent', password: 'pass' } });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(formatResponse(401, '用户名或密码错误'));
  });

  test('密码错误 - 返回401并增加登录尝试次数', async () => {
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      loginAttempts: 0,
      lockedUntil: null,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(false);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ body: { username: 'admin', password: 'wrong_password' }, ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(formatResponse(401, '用户名或密码错误'));
    expect(mockAdmin.update).toHaveBeenCalledWith({ loginAttempts: 1 });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGIN_FAILED',
      targetType: 'admin',
      targetId: '1',
      details: { method: 'password', attempts: 1 },
      ip: '127.0.0.1'
    });
    expect(generateTokens).not.toHaveBeenCalled();
  });

  test('请求参数验证失败 - 返回400', async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: '用户名不能为空' }]
    });

    const req = createMockReq({ body: {} });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '请求参数错误', {
      errors: [{ msg: '用户名不能为空' }]
    }));
  });

  test('服务器内部错误 - 返回500', async () => {
    Admin.findOne.mockRejectedValue(new Error('DB connection failed'));

    const req = createMockReq({ body: { username: 'admin', password: 'pass' } });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// logout
// ============================================================
describe('adminController.logout', () => {
  test('成功登出 - 创建审计日志并返回成功响应', async () => {
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.logout(req, res);

    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGOUT',
      targetType: 'admin',
      targetId: '1',
      ip: '127.0.0.1'
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success'));
  });
});

// ============================================================
// getOverview
// ============================================================
describe('adminController.getOverview', () => {
  test('成功获取总览数据', async () => {
    Assessment.count.mockResolvedValueOnce(100);
    User.count
      .mockResolvedValueOnce(50)
      .mockResolvedValueOnce(15);
    Assessment.count.mockResolvedValueOnce(10);

    // Mock versionDistribution
    const mockVersionRows = [
      { version: 'child', get: jest.fn().mockReturnValue('60') },
      { version: 'teen', get: jest.fn().mockReturnValue('25') },
      { version: 'parent', get: jest.fn().mockReturnValue('15') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockVersionRows);

    // Mock typeDistribution
    const mockTypeRows = [
      { typeResult: 'task_driven', get: jest.fn().mockReturnValue('40') },
      { typeResult: 'interest_driven', get: jest.fn().mockReturnValue('35') },
      { typeResult: 'value_driven', get: jest.fn().mockReturnValue('25') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockTypeRows);

    // Mock authCodeStats
    const mockAuthCodeRows = [
      { status: 'used', get: jest.fn().mockReturnValue('30') },
      { status: 'unused', get: jest.fn().mockReturnValue('70') }
    ];
    AuthCode.findAll.mockResolvedValue(mockAuthCodeRows);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.totalAssessments).toBe(100);
    expect(callArgs.data.totalUsers).toBe(50);
    expect(callArgs.data.todayAssessments).toBe(10);
    expect(callArgs.data.shareUsers).toBe(15);
    expect(callArgs.data.directUsers).toBe(35);
    expect(callArgs.data.shareConversionRate).toBe(30.0);
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.count.mockRejectedValue(new Error('DB error'));

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getTrends
// ============================================================
describe('adminController.getTrends', () => {
  test('成功获取趋势数据', async () => {
    const mockAssessments = [
      { createdAt: new Date('2024-01-15T10:00:00'), version: 'child' },
      { createdAt: new Date('2024-01-15T14:00:00'), version: 'teen' },
      { createdAt: new Date('2024-01-16T10:00:00'), version: 'parent' }
    ];
    Assessment.findAll.mockResolvedValue(mockAssessments);

    const req = createMockReq({
      query: { startDate: '2024-01-15', endDate: '2024-01-16' }
    });
    const res = createMockRes();

    await adminController.getTrends(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.dates).toBeDefined();
    expect(callArgs.data.counts).toBeDefined();
    expect(callArgs.data.versionBreakdown).toBeDefined();
  });

  test('带version过滤 - 成功获取趋势数据', async () => {
    Assessment.findAll.mockResolvedValue([]);

    const req = createMockReq({
      query: { startDate: '2024-01-15', endDate: '2024-01-16', version: 'child' }
    });
    const res = createMockRes();

    await adminController.getTrends(req, res);

    expect(Assessment.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ version: 'child' })
      })
    );
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getTrends(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// generateAuthCodes
// ============================================================
describe('adminController.generateAuthCodes', () => {
  test('成功生成授权码', async () => {
    generateAuthCode.mockReturnValue('E-TESTCODE123');
    AuthCode.findOne.mockResolvedValue(null); // No duplicate
    AuthCode.create.mockResolvedValue({ id: 1, code: 'E-TESTCODE123', version: 'E' });

    const req = createMockReq({
      body: { version: 'E', count: 3 }
    });
    const res = createMockRes();

    await adminController.generateAuthCodes(req, res);

    expect(generateAuthCode).toHaveBeenCalledWith('E');
    expect(AuthCode.create).toHaveBeenCalledTimes(3);
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'GENERATE_AUTH_CODES',
      targetType: 'auth_code',
      details: { version: 'E', count: 3 }
    });
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.generated).toBe(3);
    expect(callArgs.data.codes).toHaveLength(3);
  });

  test('请求参数验证失败 - 返回400', async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: '版本不能为空' }]
    });

    const req = createMockReq({ body: {} });
    const res = createMockRes();

    await adminController.generateAuthCodes(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '请求参数错误', {
      errors: [{ msg: '版本不能为空' }]
    }));
  });

  test('服务器内部错误 - 返回500', async () => {
    generateAuthCode.mockReturnValue('E-TESTCODE123');
    AuthCode.findOne.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({
      body: { version: 'E', count: 1 }
    });
    const res = createMockRes();

    await adminController.generateAuthCodes(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getAuthCodes
// ============================================================
describe('adminController.getAuthCodes', () => {
  test('成功获取授权码列表（默认分页）', async () => {
    const mockRows = [
      {
        id: 1, code: 'E-ABC123', version: 'E', status: 'unused',
        assessmentId: null, usedAt: null, createdAt: new Date(),
        assessment: null
      }
    ];
    AuthCode.findAndCountAll.mockResolvedValue({ count: 1, rows: mockRows });

    const req = createMockReq({ query: {} });
    const res = createMockRes();

    await adminController.getAuthCodes(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.total).toBe(1);
    expect(callArgs.data.page).toBe(1);
    expect(callArgs.data.codes).toHaveLength(1);
    expect(callArgs.data.codes[0].versionName).toBe('儿童版');
  });

  test('带过滤条件获取授权码列表', async () => {
    AuthCode.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { version: 'T', status: 'unused', keyword: 'ABC', page: '2', pageSize: '10' }
    });
    const res = createMockRes();

    await adminController.getAuthCodes(req, res);

    expect(AuthCode.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 10,
        offset: 10
      })
    );
  });

  test('带日期范围过滤获取授权码列表', async () => {
    AuthCode.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { startDate: '2024-01-01', endDate: '2024-12-31' }
    });
    const res = createMockRes();

    await adminController.getAuthCodes(req, res);

    expect(res.json).toHaveBeenCalled();
    expect(res.json.mock.calls[0][0].code).toBe(0);
  });

  test('服务器内部错误 - 返回500', async () => {
    AuthCode.findAndCountAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getAuthCodes(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// deleteAuthCode
// ============================================================
describe('adminController.deleteAuthCode', () => {
  test('成功删除未使用的授权码', async () => {
    const mockAuthCode = {
      id: 1,
      code: 'E-ABC123',
      status: 'unused',
      destroy: jest.fn()
    };
    AuthCode.findByPk.mockResolvedValue(mockAuthCode);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.deleteAuthCode(req, res);

    expect(mockAuthCode.destroy).toHaveBeenCalled();
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'DELETE_AUTH_CODE',
      targetType: 'auth_code',
      targetId: '1'
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success'));
  });

  test('授权码不存在 - 返回404', async () => {
    AuthCode.findByPk.mockResolvedValue(null);

    const req = createMockReq({ params: { id: '999' } });
    const res = createMockRes();

    await adminController.deleteAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '授权码不存在'));
  });

  test('已使用的授权码无法删除 - 返回400', async () => {
    const mockAuthCode = {
      id: 1,
      code: 'E-ABC123',
      status: 'used',
      destroy: jest.fn()
    };
    AuthCode.findByPk.mockResolvedValue(mockAuthCode);

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.deleteAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '已使用的授权码无法删除'));
    expect(mockAuthCode.destroy).not.toHaveBeenCalled();
  });

  test('服务器内部错误 - 返回500', async () => {
    AuthCode.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.deleteAuthCode(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getUsers
// ============================================================
describe('adminController.getUsers', () => {
  test('成功获取用户列表', async () => {
    const mockUsers = [
      {
        id: 'uuid-1',
        visitorId: 'visitor-1',
        ip: '127.0.0.1',
        source: 'direct',
        createdAt: new Date(),
        lastActiveAt: new Date()
      }
    ];
    User.findAndCountAll.mockResolvedValue({ count: 1, rows: mockUsers });
    Assessment.count.mockResolvedValue(3);

    const req = createMockReq({ query: { page: '1', pageSize: '50' } });
    const res = createMockRes();

    await adminController.getUsers(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.total).toBe(1);
    expect(callArgs.data.users).toHaveLength(1);
    expect(callArgs.data.users[0].assessmentCount).toBe(3);
  });

  test('带关键词搜索用户', async () => {
    User.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({ query: { keyword: 'test' } });
    const res = createMockRes();

    await adminController.getUsers(req, res);

    expect(User.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          [Op.or]: [
            { visitorId: { [Op.like]: '%test%' } },
            { id: { [Op.like]: '%test%' } }
          ]
        })
      })
    );
  });

  test('带日期范围过滤用户', async () => {
    User.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { startDate: '2024-01-01', endDate: '2024-01-31' }
    });
    const res = createMockRes();

    await adminController.getUsers(req, res);

    expect(User.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: { [Op.between]: [expect.any(Date), expect.any(Date)] }
        })
      })
    );
  });

  test('服务器内部错误 - 返回500', async () => {
    User.findAndCountAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getUsers(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getUser
// ============================================================
describe('adminController.getUser', () => {
  test('成功获取单个用户详情', async () => {
    const mockUser = {
      id: 'uuid-1',
      visitorId: 'visitor-1',
      ip: '127.0.0.1',
      source: 'direct',
      createdAt: new Date(),
      lastActiveAt: new Date()
    };
    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessments = [
      { id: 1, version: 'child', score: 30, typeResult: 'task_driven', createdAt: new Date() }
    ];
    Assessment.findAll.mockResolvedValue(mockAssessments);

    const req = createMockReq({ params: { id: 'uuid-1' } });
    const res = createMockRes();

    await adminController.getUser(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.id).toBe('uuid-1');
    expect(callArgs.data.assessmentCount).toBe(1);
  });

  test('用户不存在 - 返回404', async () => {
    User.findByPk.mockResolvedValue(null);

    const req = createMockReq({ params: { id: 'nonexistent' } });
    const res = createMockRes();

    await adminController.getUser(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '用户不存在'));
  });

  test('服务器内部错误 - 返回500', async () => {
    User.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.getUser(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getAssessments
// ============================================================
describe('adminController.getAssessments', () => {
  test('成功获取测评记录列表', async () => {
    const mockRows = [
      {
        id: 1,
        userId: 'uuid-1',
        version: 'child',
        score: 30,
        typeResult: 'task_driven',
        isDeleted: false,
        createdAt: new Date(),
        user: { visitorId: 'visitor-1' },
        authCode: { code: 'E-ABC123' }
      }
    ];
    Assessment.findAndCountAll.mockResolvedValue({ count: 1, rows: mockRows });

    const req = createMockReq({ query: { page: '1', pageSize: '50' } });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.total).toBe(1);
    expect(callArgs.data.assessments).toHaveLength(1);
    expect(callArgs.data.assessments[0].versionName).toBe('儿童版');
    expect(callArgs.data.assessments[0].typeName).toBe('任务驱动型探险家');
  });

  test('带过滤条件获取测评记录', async () => {
    Assessment.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { version: 'teen', type: 'interest_driven', startDate: '2024-01-01', endDate: '2024-01-31' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          version: 'teen',
          typeResult: 'interest_driven',
          isDeleted: false
        })
      })
    );
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findAndCountAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getAssessment
// ============================================================
describe('adminController.getAssessment', () => {
  test('成功获取单个测评记录', async () => {
    const mockAssessment = {
      id: 1,
      userId: 'uuid-1',
      version: 'child',
      score: 30,
      typeResult: 'task_driven',
      answers: { 1: 'A', 2: 'B' },
      reportContent: 'report content',
      isDeleted: false,
      createdAt: new Date(),
      user: { visitorId: 'visitor-1' },
      authCode: { code: 'E-ABC123' }
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.getAssessment(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.id).toBe(1);
    expect(callArgs.data.versionName).toBe('儿童版');
    expect(callArgs.data.typeName).toBe('任务驱动型探险家');
    expect(callArgs.data.answers).toEqual({ 1: 'A', 2: 'B' });
  });

  test('测评记录不存在 - 返回404', async () => {
    Assessment.findByPk.mockResolvedValue(null);

    const req = createMockReq({ params: { id: '999' } });
    const res = createMockRes();

    await adminController.getAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '测评记录不存在'));
  });

  test('已删除的测评记录 - 普通管理员返回404', async () => {
    const mockAssessment = {
      id: 1,
      isDeleted: 1
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.getAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '测评记录不存在'));
  });

  test('已删除的测评记录 - 超级管理员可以查看', async () => {
    const mockAssessment = {
      id: 1,
      userId: 1,
      version: 'child',
      score: 85,
      typeResult: 'task_driven',
      isDeleted: 1,
      createdAt: '2024-01-15T10:30:00.000Z',
      user: { visitorId: 'VIS001' },
      authCode: { code: 'E12345678' }
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const req = createMockReq({ params: { id: '1' }, admin: { adminId: 1, isSuperAdmin: true } });
    const res = createMockRes();

    await adminController.getAssessment(req, res);

    expect(res.status).not.toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 0,
        data: expect.objectContaining({
          id: 1,
          isDeleted: 1
        })
      })
    );
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.getAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getDeletedAssessments
// ============================================================
describe('adminController.getDeletedAssessments', () => {
  test('成功获取已删除测评记录列表', async () => {
    const mockRows = [
      {
        id: 1,
        userId: 'uuid-1',
        version: 'child',
        score: 30,
        typeResult: 'task_driven',
        isDeleted: true,
        createdAt: new Date(),
        user: { visitorId: 'visitor-1' },
        authCode: { code: 'E-ABC123' }
      }
    ];
    Assessment.findAndCountAll.mockResolvedValue({ count: 1, rows: mockRows });

    const req = createMockReq({ query: { page: '1', pageSize: '50' }, admin: { isSuperAdmin: true } });
    const res = createMockRes();

    await adminController.getDeletedAssessments(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.total).toBe(1);
    expect(callArgs.data.assessments).toHaveLength(1);
    expect(callArgs.data.assessments[0].isDeleted).toBe(true);
    expect(callArgs.data.assessments[0].versionName).toBe('儿童版');
  });

  test('带 keyword 搜索已删除测评记录', async () => {
    Assessment.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { keyword: 'TEST-USER', page: '1', pageSize: '50' },
      admin: { isSuperAdmin: true }
    });
    const res = createMockRes();

    await adminController.getDeletedAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isDeleted: true,
          [Op.or]: expect.arrayContaining([
            expect.objectContaining({ userId: { [Op.like]: '%TEST-USER%' } })
          ])
        })
      })
    );
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findAndCountAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ admin: { isSuperAdmin: true } });
    const res = createMockRes();

    await adminController.getDeletedAssessments(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// deleteAssessment
// ============================================================
describe('adminController.deleteAssessment', () => {
  test('成功逻辑删除测评记录', async () => {
    const mockAdmin = { id: 1, passwordHash: 'hashed_password' };
    Admin.findByPk.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(true);

    const mockAssessment = { id: 1, update: jest.fn() };
    Assessment.findByPk.mockResolvedValue(mockAssessment);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: '1' },
      body: { password: 'admin123', reason: 'test cleanup' }
    });
    const res = createMockRes();

    await adminController.deleteAssessment(req, res);

    expect(verifyPassword).toHaveBeenCalledWith('admin123', 'hashed_password');
    expect(mockAssessment.update).toHaveBeenCalledWith({ isDeleted: 1 });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'DELETE_ASSESSMENT',
      targetType: 'assessment',
      targetId: '1',
      details: { reason: 'test cleanup' }
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success'));
  });

  test('密码验证失败 - 返回403', async () => {
    const mockAdmin = { id: 1, passwordHash: 'hashed_password' };
    Admin.findByPk.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(false);

    const req = createMockReq({
      params: { id: '1' },
      body: { password: 'wrong_password' }
    });
    const res = createMockRes();

    await adminController.deleteAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(formatResponse(403, '密码验证失败'));
  });

  test('测评记录不存在 - 返回404', async () => {
    const mockAdmin = { id: 1, passwordHash: 'hashed_password' };
    Admin.findByPk.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(true);
    Assessment.findByPk.mockResolvedValue(null);

    const req = createMockReq({
      params: { id: '999' },
      body: { password: 'admin123' }
    });
    const res = createMockRes();

    await adminController.deleteAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '测评记录不存在'));
  });

  test('服务器内部错误 - 返回500', async () => {
    Admin.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({
      params: { id: '1' },
      body: { password: 'admin123' }
    });
    const res = createMockRes();

    await adminController.deleteAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// restoreAssessment
// ============================================================
describe('adminController.restoreAssessment', () => {
  test('成功恢复已删除的测评记录', async () => {
    const mockAssessment = {
      id: 1,
      userId: 'uuid-1',
      version: 'child',
      score: 30,
      typeResult: 'task_driven',
      isDeleted: 1,
      createdAt: new Date(),
      update: jest.fn().mockImplementation(function (data) {
        this.isDeleted = data.isDeleted;
      })
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.restoreAssessment(req, res);

    expect(mockAssessment.update).toHaveBeenCalledWith({ isDeleted: 0 });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'RESTORE_ASSESSMENT',
      targetType: 'assessment',
      targetId: '1'
    });
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });
});

// ============================================================
// getOverview - share conversion metrics
// ============================================================
describe('adminController.getOverview - 分享转化指标', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('返回正确的分享转化指标 - 混合用户', async () => {
    Assessment.count
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(10);
    User.count
      .mockResolvedValueOnce(200)
      .mockResolvedValueOnce(60);

    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);
    AuthCode.findAll.mockResolvedValue([]);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.totalUsers).toBe(200);
    expect(callArgs.data.shareUsers).toBe(60);
    expect(callArgs.data.directUsers).toBe(140);
    expect(callArgs.data.shareConversionRate).toBe(30.0);
  });

  test('全部直连用户 - 分享转化率为0', async () => {
    Assessment.count
      .mockResolvedValueOnce(50)
      .mockResolvedValueOnce(5);
    User.count
      .mockResolvedValueOnce(100)
      .mockResolvedValueOnce(0);

    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);
    AuthCode.findAll.mockResolvedValue([]);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.shareUsers).toBe(0);
    expect(callArgs.data.directUsers).toBe(100);
    expect(callArgs.data.shareConversionRate).toBe(0);
  });

  test('零用户 - 分享转化率为0', async () => {
    Assessment.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);
    User.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);

    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);
    AuthCode.findAll.mockResolvedValue([]);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.shareConversionRate).toBe(0);
    expect(callArgs.data.shareUsers).toBe(0);
    expect(callArgs.data.directUsers).toBe(0);
  });

  test('shareConversionRate 四舍五入到1位小数', async () => {
    Assessment.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(1);
    User.count
      .mockResolvedValueOnce(33)
      .mockResolvedValueOnce(10);

    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);
    AuthCode.findAll.mockResolvedValue([]);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.shareConversionRate).toBe(30.3);
    expect(callArgs.data.directUsers).toBe(23);
  });

  test('User.count 使用 source != direct 条件查询', async () => {
    Assessment.count
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(1);
    User.count
      .mockResolvedValueOnce(50)
      .mockResolvedValueOnce(20);

    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);
    AuthCode.findAll.mockResolvedValue([]);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getOverview(req, res);

    expect(User.count).toHaveBeenCalledTimes(2);
    expect(User.count).toHaveBeenNthCalledWith(2, {
      where: { source: { [Op.ne]: 'direct' } }
    });
  });
});

// ============================================================
// getAssessments - typeResult filter
// ============================================================
describe('adminController.getAssessments - typeResult 过滤参数', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('使用 typeResult 参数过滤', async () => {
    Assessment.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { typeResult: 'interest_driven' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          typeResult: 'interest_driven',
          isDeleted: false
        })
      })
    );
  });

  test('typeResult 优先于 type 参数', async () => {
    Assessment.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { type: 'task_driven', typeResult: 'interest_driven' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          typeResult: 'interest_driven'
        })
      })
    );
  });

  test('version + typeResult 组合过滤', async () => {
    Assessment.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { version: 'teen', typeResult: 'interest_driven' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          version: 'teen',
          typeResult: 'interest_driven',
          isDeleted: false
        })
      })
    );
  });

  test('version + type + keyword 组合过滤', async () => {
    Assessment.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });

    const req = createMockReq({
      query: { version: 'child', type: 'task_driven', keyword: 'test' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          version: 'child',
          typeResult: 'task_driven',
          isDeleted: false,
          [Op.or]: expect.any(Array)
        })
      })
    );
  });
});

describe('adminController.restoreAssessment', () => {
  test('测评记录不存在 - 返回404', async () => {
    Assessment.findByPk.mockResolvedValue(null);

    const req = createMockReq({ params: { id: '999' } });
    const res = createMockRes();

    await adminController.restoreAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '记录不存在或未被删除'));
  });

  test('测评记录未被删除 - 返回404', async () => {
    const mockAssessment = {
      id: 1,
      isDeleted: 0,
      update: jest.fn()
    };
    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.restoreAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '记录不存在或未被删除'));
    expect(mockAssessment.update).not.toHaveBeenCalled();
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ params: { id: '1' } });
    const res = createMockRes();

    await adminController.restoreAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// exportAssessments
// ============================================================
describe('adminController.exportAssessments', () => {
  test('成功导出测评记录为Excel', async () => {
    const mockAssessments = [
      {
        id: 1,
        userId: 'uuid-1',
        version: 'child',
        score: 30,
        typeResult: 'task_driven',
        createdAt: new Date('2024-01-15T10:00:00'),
        user: { visitorId: 'visitor-1' },
        authCode: { code: 'E-ABC123', status: 'used' }
      }
    ];
    Assessment.findAll.mockResolvedValue(mockAssessments);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      query: {},
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportAssessments(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', expect.stringContaining('attachment; filename="assessments_'));
    expect(res.setHeader).toHaveBeenCalledWith('Content-Length', expect.any(Number));
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'EXPORT_ASSESSMENTS',
      targetType: 'assessment',
      details: { count: 1, filters: { startDate: undefined, endDate: undefined, version: undefined, type: undefined } }
    });
  });

  test('带过滤条件导出测评记录', async () => {
    Assessment.findAll.mockResolvedValue([]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      query: { version: 'child', type: 'task_driven', startDate: '2024-01-01', endDate: '2024-01-31' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportAssessments(req, res);

    expect(Assessment.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          version: 'child',
          typeResult: 'task_driven',
          isDeleted: false
        })
      })
    );
  });

  test('assessment with unused authCode covers 未使用 branch on line 513', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAssessment = {
      id: 2, userId: 2, user: { visitorId: 'v2' },
      version: 'teen', score: 18, typeResult: 'interest_driven',
      isDeleted: false, createdAt: new Date(),
      authCode: { code: 'T-UNUSED01', status: 'unused' }
    };

    Assessment.findAll.mockResolvedValue([mockAssessment]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ query: {}, admin: { adminId: 1 } });
    const res = createMockRes();

    await adminController.exportAssessments(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ query: {}, admin: { adminId: 1 } });
    const res = createMockRes();

    await adminController.exportAssessments(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '导出失败'));
  });
});

// ============================================================
// exportAuthCodes
// ============================================================
describe('adminController.exportAuthCodes', () => {
  test('成功导出授权码为Excel', async () => {
    const mockAuthCodes = [
      {
        code: 'E-ABC123',
        version: 'E',
        status: 'unused',
        createdAt: new Date('2024-01-15T10:00:00'),
        usedAt: null,
        assessment: { id: null }
      }
    ];
    AuthCode.findAll.mockResolvedValue(mockAuthCodes);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      query: {},
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportAuthCodes(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', expect.stringContaining('attachment; filename="auth-codes_'));
    expect(res.setHeader).toHaveBeenCalledWith('Content-Length', expect.any(Number));
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'EXPORT_AUTH_CODES',
      targetType: 'auth_code',
      details: {
        count: 1,
        filters: { version: undefined, status: undefined, startDate: undefined, endDate: undefined }
      }
    });
  });

  test('导出C码覆盖childUsedAt和parentUsedAt分支', async () => {
    const mockAuthCodes = [
      {
        code: 'C-ABC123',
        version: 'C',
        status: 'used',
        createdAt: new Date('2024-01-15T10:00:00'),
        usedAt: new Date('2024-01-15T12:00:00'),
        childUsedAt: new Date('2024-01-15T12:00:00'),
        parentUsedAt: null,
        assessment: { id: 1 }
      }
    ];
    AuthCode.findAll.mockResolvedValue(mockAuthCodes);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      query: {},
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportAuthCodes(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
  });

  test('带过滤条件导出授权码', async () => {
    AuthCode.findAll.mockResolvedValue([]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      query: { version: 'E', status: 'unused', startDate: '2024-01-01', endDate: '2024-01-31' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportAuthCodes(req, res);

    expect(AuthCode.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          version: 'E',
          status: 'unused'
        })
      })
    );
  });

  test('服务器内部错误 - 返回500', async () => {
    AuthCode.findAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ query: {}, admin: { adminId: 1 } });
    const res = createMockRes();

    await adminController.exportAuthCodes(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '导出失败'));
  });
});

// ============================================================
// exportUserData
// ============================================================
describe('adminController.exportUserData', () => {
  test('用户不存在 - 返回404', async () => {
    User.findByPk.mockResolvedValue(null);

    const req = createMockReq({ params: { id: 'nonexistent' }, query: {} });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '用户不存在'));
  });

  test('成功导出用户数据为JSON格式', async () => {
    const mockUser = {
      id: 'uuid-1',
      visitorId: 'visitor-1',
      ip: '127.0.0.1',
      source: 'direct',
      createdAt: new Date('2024-01-15'),
      lastActiveAt: new Date('2024-01-20')
    };
    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessments = [
      {
        id: 1,
        version: 'child',
        score: 30,
        typeResult: 'task_driven',
        answers: { 1: 'A', 2: 'B' },
        createdAt: new Date('2024-01-16'),
        authCode: { code: 'E-ABC123' }
      }
    ];
    Assessment.findAll.mockResolvedValue(mockAssessments);

    const mockUsedAuthCodes = [
      { code: 'E-ABC123', version: 'E', usedAt: new Date('2024-01-16'), assessmentId: 1 }
    ];
    AuthCode.findAll.mockResolvedValue(mockUsedAuthCodes);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-1' },
      query: { format: 'json' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/json');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', expect.stringContaining('attachment; filename="user-uuid-1-data_'));
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: 'uuid-1',
      details: { format: 'json', userId: 'uuid-1' }
    });
  });

  test('成功导出用户数据为Excel格式（默认）', async () => {
    const mockUser = {
      id: 'uuid-1',
      visitorId: 'visitor-1',
      ip: '127.0.0.1',
      source: 'direct',
      createdAt: new Date('2024-01-15'),
      lastActiveAt: new Date('2024-01-20')
    };
    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessments = [
      {
        id: 1,
        version: 'child',
        score: 30,
        typeResult: 'task_driven',
        createdAt: new Date('2024-01-16'),
        authCode: { code: 'E-ABC123' }
      }
    ];
    Assessment.findAll.mockResolvedValue(mockAssessments);

    const mockUsedAuthCodes = [
      { code: 'E-ABC123', version: 'E', usedAt: new Date('2024-01-16'), assessmentId: 1 }
    ];
    AuthCode.findAll.mockResolvedValue(mockUsedAuthCodes);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-1' },
      query: { format: 'excel' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.setHeader).toHaveBeenCalledWith('Content-Disposition', expect.stringContaining('attachment; filename="user-uuid-1-data_'));
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'EXPORT_USER_DATA',
      targetType: 'user',
      targetId: 'uuid-1',
      details: { format: 'excel', userId: 'uuid-1' }
    });
  });

  test('默认格式为Excel（不传format参数）', async () => {
    const mockUser = {
      id: 'uuid-1',
      visitorId: 'visitor-1',
      ip: '127.0.0.1',
      source: 'direct',
      createdAt: new Date('2024-01-15'),
      lastActiveAt: new Date('2024-01-20')
    };
    User.findByPk.mockResolvedValue(mockUser);

    Assessment.findAll.mockResolvedValue([]);
    AuthCode.findAll.mockResolvedValue([]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-1' },
      query: {}, // No format param, defaults to 'excel'
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    // Should send Excel, not JSON
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  });

  test('服务器内部错误 - 返回500', async () => {
    User.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ params: { id: '1' }, query: {} });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '导出失败'));
  });
});

// Branch coverage: authCodeStats.find() fallback, typeNames fallback, authCode null
describe('adminController - branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('getOverview: auth stats with only unused codes (used=0 triggers || 0 fallback)', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    Assessment.count.mockResolvedValue(5);

    const mockVersionDist = [
      { version: 'child', get: jest.fn(() => '3') },
      { version: 'teen', get: jest.fn(() => '2') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockVersionDist);

    const mockTypeDist = [
      { typeResult: 'task_driven', get: jest.fn(() => '2') },
      { typeResult: 'interest_driven', get: jest.fn(() => '3') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockTypeDist);

    User.count.mockResolvedValue(10);
    Assessment.findAll.mockResolvedValueOnce([{ get: jest.fn(() => '1') }]);

    // Only unused - find() for 'used' returns undefined, triggering || 0
    const unusedStat = { status: 'unused', get: jest.fn(() => '5') };
    AuthCode.findAll.mockResolvedValue([unusedStat]);

    const req = createMockReq({ admin: { adminId: 1 } });
    const res = createMockRes();

    await adminController.getOverview(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.authCodeStats.used).toBe(0);
    expect(callArgs.data.authCodeStats.unused).toBe(5);
  });

  test('getAssessments: assessment with invalid typeResult triggers fallback', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAssessment = {
      id: 1, userId: 1, user: { visitorId: 'v1' },
      version: 'child', score: 20, typeResult: 'unknown_type',
      isDeleted: false, createdAt: new Date(),
      authCode: { code: 'E123456789012', status: 'used' }
    };

    Assessment.findAndCountAll.mockResolvedValue({ count: 1, rows: [mockAssessment] });

    const req = createMockReq({ query: { page: 1, pageSize: 10 } });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.assessments[0].typeName).toBe('unknown_type');
  });

  test('getAssessment: assessment with invalid typeResult triggers || fallback', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAssessment = {
      id: 1, userId: 1, user: { visitorId: 'v1' },
      version: 'teen', score: 20, typeResult: 'invalid_type',
      answers: {}, reportContent: null, isDeleted: false,
      createdAt: new Date(), authCodeId: null, authCode: null
    };

    Assessment.findByPk.mockResolvedValue(mockAssessment);

    const req = createMockReq({ params: { id: 1 } });
    const res = createMockRes();

    await adminController.getAssessment(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.typeName).toBe('invalid_type');
  });

  test('exportAssessments: assessment with null authCode covers optional chaining', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAssessment = {
      id: 1, userId: 1, user: null,
      version: 'child', score: 20, typeResult: 'task_driven',
      authCode: null, isDeleted: false, createdAt: new Date()
    };

    Assessment.findAll.mockResolvedValue([mockAssessment]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ query: {} });
    const res = createMockRes();

    await adminController.exportAssessments(req, res);

    expect(res.setHeader).toHaveBeenCalled();
    expect(res.send).toHaveBeenCalled();
  });

  test('exportAuthCodes: auth code with null assessment covers optional chaining', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAuthCode = {
      code: 'E12345678', version: 'E', status: 'unused',
      usedAt: null, createdAt: new Date(), assessment: null
    };

    AuthCode.findAll.mockResolvedValue([mockAuthCode]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ query: {} });
    const res = createMockRes();

    await adminController.exportAuthCodes(req, res);

    expect(res.setHeader).toHaveBeenCalled();
    expect(res.send).toHaveBeenCalled();
  });

  test('exportUserData: user with null lastActiveAt and null source covers fallbacks', async () => {
    const mockUser = {
      id: 'uuid-1', visitorId: 'visitor-1', ip: null, source: null,
      createdAt: new Date('2024-01-15'), lastActiveAt: null
    };

    User.findByPk.mockResolvedValue(mockUser);
    Assessment.findAll.mockResolvedValue([]);
    AuthCode.findAll.mockResolvedValue([]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-1' }, query: { format: 'excel' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalled();
  });
});

describe('adminController - branch coverage additions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('getOverview: only used authCodeStats (no unused) triggers || 0 for unused', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    Assessment.count.mockResolvedValue(5);
    User.count.mockResolvedValue(3);

    const mockVersionDist = [
      { version: 'child', get: jest.fn(() => '3') },
      { version: 'teen', get: jest.fn(() => '2') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockVersionDist);

    const mockTypeDist = [
      { typeResult: 'task_driven', get: jest.fn(() => '3') },
      { typeResult: 'interest_driven', get: jest.fn(() => '2') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockTypeDist);

    const mockTodayCount = 1;
    Assessment.count.mockResolvedValueOnce(mockTodayCount);

    const usedStat = { status: 'used', get: jest.fn(() => '4') };
    AuthCode.findAll.mockResolvedValue([usedStat]);

    const req = createMockReq({ admin: { adminId: 1 } });
    const res = createMockRes();

    await adminController.getOverview(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.authCodeStats.used).toBe(4);
    expect(callArgs.data.authCodeStats.unused).toBe(0);
  });

  test('getAssessments: authCode with status unused shows 未使用', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAssessment = {
      id: 1, userId: 1, user: { visitorId: 'v1' },
      version: 'child', score: 20, typeResult: 'task_driven',
      isDeleted: false, createdAt: new Date(),
      authCode: { code: 'E123456789012', status: 'unused' }
    };

    Assessment.findAndCountAll.mockResolvedValue({ count: 1, rows: [mockAssessment] });

    const req = createMockReq({ query: { page: 1, pageSize: 10 } });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.data.assessments[0].typeName).toBe('任务驱动型探险家');
  });

  test('exportAssessments: assessment with unknown version uses fallback', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAssessment = {
      id: 1, userId: 1, user: { visitorId: 'v1' },
      version: 'unknown_ver', score: 20, typeResult: 'task_driven',
      authCode: { code: 'E123456789012', status: 'used' },
      isDeleted: false, createdAt: new Date()
    };

    Assessment.findAll.mockResolvedValue([mockAssessment]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ query: {} });
    const res = createMockRes();

    await adminController.exportAssessments(req, res);

    expect(res.setHeader).toHaveBeenCalled();
    expect(res.send).toHaveBeenCalled();
  });

  test('exportAuthCodes: authCode with unknown version uses fallback', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockAuthCode = {
      code: 'X12345678', version: 'X', status: 'used',
      usedAt: new Date(), createdAt: new Date(), assessment: { id: 5 }
    };

    AuthCode.findAll.mockResolvedValue([mockAuthCode]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ query: {} });
    const res = createMockRes();

    await adminController.exportAuthCodes(req, res);

    expect(res.setHeader).toHaveBeenCalled();
    expect(res.send).toHaveBeenCalled();
  });

  test('exportUserData: assessment with unknown version and null authCode covers fallback branches', async () => {
    const mockUser = {
      id: 'uuid-1', visitorId: 'visitor-1', ip: '192.168.1.1', source: 'wechat',
      createdAt: new Date('2024-01-15'), lastActiveAt: new Date('2024-01-20')
    };

    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessment = {
      id: 1, version: 'unknown_ver', score: 20,
      typeResult: 'weird_type', authCode: null, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    AuthCode.findAll.mockResolvedValue([]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-1' }, query: { format: 'excel' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalled();
  });

  test('exportUserData: json format covers JSON export branch', async () => {
    const mockUser = {
      id: 'uuid-2', visitorId: 'visitor-2', ip: '10.0.0.1', source: 'direct',
      createdAt: new Date('2024-02-01'), lastActiveAt: new Date('2024-02-05')
    };

    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessment = {
      id: 2, version: 'child', score: 25,
      typeResult: 'task_driven', authCode: { code: 'E123456789012' }, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    const mockAuthCode = {
      code: 'E123456789012', version: 'E', usedAt: new Date(), assessmentId: 2
    };
    AuthCode.findAll.mockResolvedValue([mockAuthCode]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-2' }, query: { format: 'json' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/json');
    expect(res.send).toHaveBeenCalled();
  });

  test('exportUserData: user with null ip and null source covers null fallbacks', async () => {
    const mockUser = {
      id: 'uuid-3', visitorId: 'visitor-3', ip: null, source: null,
      createdAt: new Date('2024-03-01'), lastActiveAt: null
    };

    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessment = {
      id: 3, version: 'child', score: 30,
      typeResult: 'interest_driven', authCode: null, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    AuthCode.findAll.mockResolvedValue([]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-3' }, query: { format: 'excel' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalled();
  });

  test('exportUserData: usedAuthCodes with null usedAt and null assessmentId covers lines 708-710', async () => {
    const mockUser = {
      id: 'uuid-4', visitorId: 'visitor-4', ip: '10.0.0.1', source: 'direct',
      createdAt: new Date('2024-04-01'), lastActiveAt: new Date('2024-04-05')
    };

    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessment = {
      id: 4, version: 'parent', score: 5,
      typeResult: 'supervisor', authCode: { code: 'P123456789012' }, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    const mockUsedAuthCode = {
      code: 'E-UNUSED01', version: 'E',
      usedAt: null, assessmentId: null
    };
    AuthCode.findAll.mockResolvedValue([mockUsedAuthCode]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-4' }, query: { format: 'excel' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
  });

  test('exportUserData: authCode with unknown version covers versionCodeNames fallback on line 708', async () => {
    const mockUser = {
      id: 'uuid-5', visitorId: 'visitor-5', ip: '10.0.0.2', source: 'direct',
      createdAt: new Date('2024-05-01'), lastActiveAt: new Date('2024-05-05')
    };

    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessment = {
      id: 5, version: 'child', score: 25,
      typeResult: 'task_driven', authCode: { code: 'X999999999999' }, createdAt: new Date()
    };
    Assessment.findAll.mockResolvedValue([mockAssessment]);

    const mockUsedAuthCode = {
      code: 'X999999999999', version: 'X',
      usedAt: new Date(), assessmentId: 5
    };
    AuthCode.findAll.mockResolvedValue([mockUsedAuthCode]);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      params: { id: 'uuid-5' }, query: { format: 'excel' },
      admin: { adminId: 1 }
    });
    const res = createMockRes();

    await adminController.exportUserData(req, res);

    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    expect(res.send).toHaveBeenCalledWith(expect.any(Buffer));
  });
});

// ============================================================
// getDistribution
// ============================================================
describe('adminController.getDistribution', () => {
  test('成功获取分布数据', async () => {
    // Mock versionDistribution
    const mockVersionDist = [
      { version: 'child', get: jest.fn().mockReturnValue('60') },
      { version: 'teen', get: jest.fn().mockReturnValue('25') },
      { version: 'parent', get: jest.fn().mockReturnValue('15') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockVersionDist);

    // Mock typeDistribution
    const mockTypeDist = [
      { version: 'child', typeResult: 'task_driven', get: jest.fn().mockReturnValue('20') },
      { version: 'child', typeResult: 'interest_driven', get: jest.fn().mockReturnValue('25') },
      { version: 'child', typeResult: 'value_driven', get: jest.fn().mockReturnValue('15') },
      { version: 'teen', typeResult: 'task_driven', get: jest.fn().mockReturnValue('10') },
      { version: 'teen', typeResult: 'interest_driven', get: jest.fn().mockReturnValue('8') },
      { version: 'teen', typeResult: 'value_driven', get: jest.fn().mockReturnValue('7') }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockTypeDist);

    // Mock scoreDistribution
    const mockScoreDist = [
      { version: 'child', get: jest.fn((key) => ({ minScore: '10', maxScore: '50', avgScore: '30.5' }[key])) },
      { version: 'teen', get: jest.fn((key) => ({ minScore: '5', maxScore: '30', avgScore: '18.2' }[key])) }
    ];
    Assessment.findAll.mockResolvedValueOnce(mockScoreDist);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getDistribution(req, res);

    expect(Assessment.findAll).toHaveBeenCalledTimes(3);
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.versionDistribution).toEqual({ child: 60, teen: 25, parent: 15 });
    expect(callArgs.data.typeDistribution).toEqual({
      child: { task_driven: 20, interest_driven: 25, value_driven: 15 },
      teen: { task_driven: 10, interest_driven: 8, value_driven: 7 }
    });
    expect(callArgs.data.scoreDistribution).toEqual({
      child: { min: 10, max: 50, avg: 30.5 },
      teen: { min: 5, max: 30, avg: 18.2 }
    });
  });

  test('空数据 - 返回空分布对象', async () => {
    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);
    Assessment.findAll.mockResolvedValueOnce([]);

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getDistribution(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.versionDistribution).toEqual({});
    expect(callArgs.data.typeDistribution).toEqual({});
    expect(callArgs.data.scoreDistribution).toEqual({});
  });

  test('服务器内部错误 - 返回500', async () => {
    Assessment.findAll.mockRejectedValue(new Error('DB error'));

    const req = createMockReq();
    const res = createMockRes();

    await adminController.getDistribution(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getUserAssessments
// ============================================================
describe('adminController.getUserAssessments', () => {
  test('成功获取用户测评记录列表', async () => {
    const mockUser = {
      id: 'uuid-1',
      visitorId: 'visitor-1'
    };
    User.findByPk.mockResolvedValue(mockUser);

    const mockAssessments = [
      {
        id: 1,
        version: 'child',
        score: 30,
        typeResult: 'task_driven',
        createdAt: new Date('2024-01-15'),
        authCode: { code: 'E-ABC123' }
      },
      {
        id: 2,
        version: 'teen',
        score: 18,
        typeResult: 'interest_driven',
        createdAt: new Date('2024-01-10'),
        authCode: null
      }
    ];
    Assessment.findAndCountAll.mockResolvedValue({ count: 2, rows: mockAssessments });

    const req = createMockReq({ params: { id: 'uuid-1' }, query: { page: '1', pageSize: '50' } });
    const res = createMockRes();

    await adminController.getUserAssessments(req, res);

    expect(User.findByPk).toHaveBeenCalledWith('uuid-1');
    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'uuid-1', isDeleted: false },
        limit: 50,
        offset: 0,
        order: [[col('Assessment.created_at'), 'DESC']]
      })
    );
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.total).toBe(2);
    expect(callArgs.data.page).toBe(1);
    expect(callArgs.data.pageSize).toBe(50);
    expect(callArgs.data.userId).toBe('uuid-1');
    expect(callArgs.data.visitorId).toBe('visitor-1');
    expect(callArgs.data.assessments).toHaveLength(2);
    expect(callArgs.data.assessments[0].versionName).toBe('儿童版');
    expect(callArgs.data.assessments[0].typeName).toBe('任务驱动型探险家');
    expect(callArgs.data.assessments[1].versionName).toBe('青少年版');
    expect(callArgs.data.assessments[1].typeName).toBe('兴趣驱动型闯关者');
  });

  test('用户不存在 - 返回404', async () => {
    User.findByPk.mockResolvedValue(null);

    const req = createMockReq({ params: { id: 'nonexistent' } });
    const res = createMockRes();

    await adminController.getUserAssessments(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '用户不存在'));
    expect(Assessment.findAndCountAll).not.toHaveBeenCalled();
  });

  test('服务器内部错误 - 返回500', async () => {
    User.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ params: { id: 'uuid-1' } });
    const res = createMockRes();

    await adminController.getUserAssessments(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// getAdmins
// ============================================================
describe('adminController.getAdmins', () => {
  test('超级管理员成功获取管理员列表', async () => {
    const mockAdmins = [
      { id: 1, username: 'superadmin', isSuperAdmin: true, isActive: true, lastLoginAt: new Date(), createdAt: new Date() },
      { id: 2, username: 'admin1', isSuperAdmin: false, isActive: true, lastLoginAt: null, createdAt: new Date() }
    ];
    Admin.findAll.mockResolvedValue(mockAdmins);

    const req = createMockReq({ admin: { adminId: 1 } });
    const res = createMockRes();

    await adminController.getAdmins(req, res);

    expect(Admin.findAll).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data).toHaveLength(2);
  });

  test('isSuperAdmin check handled by middleware - controller proceeds', async () => {
    // isSuperAdmin check is now in requireSuperAdmin middleware
    // Controller proceeds directly to fetch admins
    const mockAdmins = [
      { id: 1, username: 'superadmin', isSuperAdmin: true, isActive: true, lastLoginAt: new Date(), createdAt: new Date() },
      { id: 2, username: 'admin1', isSuperAdmin: false, isActive: true, lastLoginAt: null, createdAt: new Date() }
    ];
    Admin.findAll.mockResolvedValue(mockAdmins);

    const req = createMockReq({ admin: { adminId: 2 } });
    const res = createMockRes();

    await adminController.getAdmins(req, res);

    expect(Admin.findAll).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });
});

// ============================================================
// login - lockout and login attempt tracking
// ============================================================
describe('adminController.login - 登录尝试追踪与账户锁定', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('账户已锁定 - 返回423', async () => {
    const futureDate = new Date(Date.now() + 30 * 60 * 1000);
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      lockedUntil: futureDate,
      loginAttempts: 5,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);

    const req = createMockReq({ body: { username: 'admin', password: 'admin123' }, ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(res.status).toHaveBeenCalledWith(423);
    expect(res.json).toHaveBeenCalledWith(formatResponse(423, '账户已锁定，请稍后再试'));
    expect(verifyPassword).not.toHaveBeenCalled();
    expect(generateTokens).not.toHaveBeenCalled();
  });

  test('锁定已过期 - 允许登录', async () => {
    const pastDate = new Date(Date.now() - 30 * 60 * 1000);
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      lockedUntil: pastDate,
      loginAttempts: 5,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(true);
    generateTokens.mockReturnValue({
      accessToken: 'access_token_123',
      refreshToken: 'refresh_token_456'
    });
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ body: { username: 'admin', password: 'admin123' }, ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(verifyPassword).toHaveBeenCalledWith('admin123', 'hashed_password');
    expect(mockAdmin.update).toHaveBeenCalledWith({
      lastLoginAt: expect.any(Date), loginAttempts: 0, lockedUntil: null
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success', expect.objectContaining({
      id: 1,
      accessToken: 'access_token_123'
    })));
  });

  test('第5次失败登录 - 触发账户锁定30分钟', async () => {
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      loginAttempts: 4,
      lockedUntil: null,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(false);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ body: { username: 'admin', password: 'wrong' }, ip: '10.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(mockAdmin.update).toHaveBeenCalledWith({
      loginAttempts: 5,
      lockedUntil: expect.any(Date)
    });
    const updateCall = mockAdmin.update.mock.calls[0][0];
    const lockedUntil = updateCall.lockedUntil;
    const thirtyMinFromNow = new Date(Date.now() + 30 * 60 * 1000);
    expect(lockedUntil.getTime()).toBeGreaterThan(Date.now() - 1000);
    expect(lockedUntil.getTime()).toBeLessThanOrEqual(thirtyMinFromNow.getTime() + 1000);

    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGIN_FAILED',
      targetType: 'admin',
      targetId: '1',
      details: { method: 'password', attempts: 5 },
      ip: '10.0.0.1'
    });
    expect(res.status).toHaveBeenCalledWith(401);
  });

  test('连续失败登录 - loginAttempts递增', async () => {
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      loginAttempts: 2,
      lockedUntil: null,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(false);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ body: { username: 'admin', password: 'wrong' }, ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(mockAdmin.update).toHaveBeenCalledWith({ loginAttempts: 3 });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGIN_FAILED',
      targetType: 'admin',
      targetId: '1',
      details: { method: 'password', attempts: 3 },
      ip: '127.0.0.1'
    });
  });

  test('成功登录后重置loginAttempts和lockedUntil', async () => {
    const mockAdmin = {
      id: 1,
      username: 'admin',
      passwordHash: 'hashed_password',
      lockedUntil: null,
      loginAttempts: 3,
      update: jest.fn()
    };
    Admin.findOne.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(true);
    generateTokens.mockReturnValue({
      accessToken: 'access_token_123',
      refreshToken: 'refresh_token_456'
    });
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({ body: { username: 'admin', password: 'admin123' }, ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.login(req, res);

    expect(mockAdmin.update).toHaveBeenCalledWith({
      lastLoginAt: expect.any(Date), loginAttempts: 0, lockedUntil: null
    });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'LOGIN',
      targetType: 'admin',
      targetId: '1',
      details: { method: 'password' },
      ip: '127.0.0.1'
    });
  });
});

// ============================================================
// logout - audit logging
// ============================================================
describe('adminController.logout - 审计日志', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('登出失败 - 返回500', async () => {
    AuditLog.create.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({ ip: '127.0.0.1' });
    const res = createMockRes();

    await adminController.logout(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

test('服务器内部错误 - 返回500', async () => {
  Admin.findAll.mockRejectedValue(new Error('DB error'));

  const req = createMockReq({ admin: { adminId: 1 } });
  const res = createMockRes();

  await adminController.getAdmins(req, res);

  expect(res.status).toHaveBeenCalledWith(500);
  expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
});

// ============================================================
// createAdmin
// ============================================================
describe('adminController.createAdmin', () => {
  test('超级管理员成功创建新管理员', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValue(mockSuperAdmin);
    Admin.findOne.mockResolvedValue(null);
    hashPassword.mockResolvedValue('hashed_password_123');
    
    const mockNewAdmin = { id: 3, username: 'newadmin', isSuperAdmin: false };
    Admin.create.mockResolvedValue(mockNewAdmin);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { username: 'newadmin', password: 'password123', isSuperAdmin: false }
    });
    const res = createMockRes();

    await adminController.createAdmin(req, res);

    expect(Admin.findOne).toHaveBeenCalledWith({ where: { username: 'newadmin' } });
    expect(hashPassword).toHaveBeenCalledWith('password123');
    expect(Admin.create).toHaveBeenCalledWith({
      username: 'newadmin',
      passwordHash: 'hashed_password_123',
      isSuperAdmin: false,
      isActive: true
    });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'CREATE_ADMIN',
      targetType: 'admin',
      targetId: 3,
      details: { username: 'newadmin', isSuperAdmin: false }
    });
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
    expect(callArgs.data.id).toBe(3);
  });

  test('创建超级管理员 - 正确传递isSuperAdmin', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValue(mockSuperAdmin);
    Admin.findOne.mockResolvedValue(null);
    hashPassword.mockResolvedValue('hashed_password');
    
    const mockNewAdmin = { id: 4, username: 'newsuper', isSuperAdmin: true };
    Admin.create.mockResolvedValue(mockNewAdmin);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { username: 'newsuper', password: 'password123', isSuperAdmin: true }
    });
    const res = createMockRes();

    await adminController.createAdmin(req, res);

    expect(Admin.create).toHaveBeenCalledWith(expect.objectContaining({
      isSuperAdmin: true
    }));
    expect(AuditLog.create).toHaveBeenCalledWith(expect.objectContaining({
      details: expect.objectContaining({ isSuperAdmin: true })
    }));
  });

  test('isSuperAdmin check handled by middleware - controller proceeds', async () => {
    // isSuperAdmin check is now in requireSuperAdmin middleware
    Admin.findOne.mockResolvedValue(null);
    hashPassword.mockResolvedValue('hashed_password_123');
    
    const mockNewAdmin = { id: 3, username: 'newadmin', isSuperAdmin: false };
    Admin.create.mockResolvedValue(mockNewAdmin);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 2 },
      body: { username: 'newadmin', password: 'password123', isSuperAdmin: false }
    });
    const res = createMockRes();

    await adminController.createAdmin(req, res);

    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });

  test('用户名已存在返回400', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValue(mockSuperAdmin);
    Admin.findOne.mockResolvedValue({ id: 2, username: 'existing' });

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { username: 'existing', password: 'password123' }
    });
    const res = createMockRes();

    await adminController.createAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '用户名已存在'));
    expect(Admin.create).not.toHaveBeenCalled();
  });

  test('请求参数验证失败 - 返回400', async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: '用户名不能为空' }]
    });

    const req = createMockReq({ body: {} });
    const res = createMockRes();

    await adminController.createAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '请求参数错误', {
      errors: [{ msg: '用户名不能为空' }]
    }));
  });

  test('服务器内部错误 - 返回500', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValue(mockSuperAdmin);
    Admin.findOne.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { username: 'newadmin', password: 'password123' }
    });
    const res = createMockRes();

    await adminController.createAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// changeOwnPassword
// ============================================================
describe('adminController.changeOwnPassword', () => {
  test('成功修改自己的密码', async () => {
    const mockAdmin = { id: 1, username: 'admin', passwordHash: 'old_hash', update: jest.fn() };
    Admin.findByPk.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(true);
    hashPassword.mockResolvedValue('new_hash');
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { oldPassword: 'oldpass123', newPassword: 'newpass123' }
    });
    const res = createMockRes();

    await adminController.changeOwnPassword(req, res);

    expect(verifyPassword).toHaveBeenCalledWith('oldpass123', 'old_hash');
    expect(hashPassword).toHaveBeenCalledWith('newpass123');
    expect(mockAdmin.update).toHaveBeenCalledWith({ passwordHash: 'new_hash' });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'CHANGE_OWN_PASSWORD',
      targetType: 'admin',
      targetId: 1,
      details: { username: 'admin' }
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success'));
  });

  test('管理员不存在返回404', async () => {
    Admin.findByPk.mockResolvedValue(null);

    const req = createMockReq({
      admin: { adminId: 999 },
      body: { oldPassword: 'oldpass', newPassword: 'newpass' }
    });
    const res = createMockRes();

    await adminController.changeOwnPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '管理员不存在'));
  });

  test('原密码错误返回400', async () => {
    const mockAdmin = { id: 1, username: 'admin', passwordHash: 'old_hash', update: jest.fn() };
    Admin.findByPk.mockResolvedValue(mockAdmin);
    verifyPassword.mockResolvedValue(false);

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { oldPassword: 'wrongpass', newPassword: 'newpass123' }
    });
    const res = createMockRes();

    await adminController.changeOwnPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '原密码错误'));
    expect(hashPassword).not.toHaveBeenCalled();
  });

  test('请求参数验证失败 - 返回400', async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: '原密码不能为空' }]
    });

    const req = createMockReq({ body: {} });
    const res = createMockRes();

    await adminController.changeOwnPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '请求参数错误', {
      errors: [{ msg: '原密码不能为空' }]
    }));
  });

  test('服务器内部错误 - 返回500', async () => {
    Admin.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({
      admin: { adminId: 1 },
      body: { oldPassword: 'oldpass', newPassword: 'newpass' }
    });
    const res = createMockRes();

    await adminController.changeOwnPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// deleteAdmin
// ============================================================
describe('adminController.deleteAdmin', () => {
  test('超级管理员成功删除普通管理员', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValue(mockSuperAdmin);

    const mockTargetAdmin = { id: 2, username: 'admin1', isSuperAdmin: false, destroy: jest.fn() };
    Admin.findByPk.mockResolvedValueOnce(mockSuperAdmin).mockResolvedValueOnce(mockTargetAdmin);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '2' }
    });
    const res = createMockRes();

    await adminController.deleteAdmin(req, res);

    expect(mockTargetAdmin.destroy).toHaveBeenCalled();
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'DELETE_ADMIN',
      targetType: 'admin',
      targetId: 2,
      details: { username: 'admin1' }
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success'));
  });

  test('isSuperAdmin check handled by middleware - controller proceeds to delete', async () => {
    const mockCurrentAdmin = { id: 2, username: 'admin1', isSuperAdmin: false };
    const mockTargetAdmin = { id: 3, username: 'admin2', isSuperAdmin: false, destroy: jest.fn() };
    Admin.findByPk.mockResolvedValueOnce(mockCurrentAdmin).mockResolvedValueOnce(mockTargetAdmin);
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 2 },
      params: { id: '3' }
    });
    const res = createMockRes();

    await adminController.deleteAdmin(req, res);

    expect(mockTargetAdmin.destroy).toHaveBeenCalled();
  });

  test('不能删除自己返回400', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValue(mockSuperAdmin);

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '1' }
    });
    const res = createMockRes();

    await adminController.deleteAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '不能删除自己'));
  });

  test('目标管理员不存在返回404', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValueOnce(mockSuperAdmin).mockResolvedValueOnce(null);

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '999' }
    });
    const res = createMockRes();

    await adminController.deleteAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '管理员不存在'));
  });

  test('不能删除超级管理员返回400', async () => {
    const mockSuperAdmin = { id: 1, username: 'superadmin', isSuperAdmin: true };
    const mockTargetSuper = { id: 2, username: 'superadmin2', isSuperAdmin: true };
    Admin.findByPk.mockResolvedValueOnce(mockSuperAdmin).mockResolvedValueOnce(mockTargetSuper);

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '2' }
    });
    const res = createMockRes();

    await adminController.deleteAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '不能删除超级管理员'));
  });

  test('服务器内部错误 - 返回500', async () => {
    Admin.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '2' }
    });
    const res = createMockRes();

    await adminController.deleteAdmin(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

// ============================================================
// changeAdminPassword
// ============================================================
describe('adminController.changeAdminPassword', () => {
  test('超级管理员成功修改其他管理员密码', async () => {
    const mockTargetAdmin = { id: 2, username: 'admin1', update: jest.fn() };
    Admin.findByPk.mockResolvedValue(mockTargetAdmin);
    hashPassword.mockResolvedValue('new_hashed_password');
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '2' },
      body: { newPassword: 'newpass123' }
    });
    const res = createMockRes();

    await adminController.changeAdminPassword(req, res);

    expect(hashPassword).toHaveBeenCalledWith('newpass123');
    expect(mockTargetAdmin.update).toHaveBeenCalledWith({ passwordHash: 'new_hashed_password' });
    expect(AuditLog.create).toHaveBeenCalledWith({
      adminId: 1,
      action: 'CHANGE_ADMIN_PASSWORD',
      targetType: 'admin',
      targetId: 2,
      details: { username: 'admin1' }
    });
    expect(res.json).toHaveBeenCalledWith(formatResponse(0, 'success'));
  });

  test('isSuperAdmin check handled by middleware - controller proceeds', async () => {
    const mockTargetAdmin = { id: 3, username: 'admin2', update: jest.fn() };
    Admin.findByPk.mockResolvedValue(mockTargetAdmin);
    hashPassword.mockResolvedValue('new_hashed_password');
    AuditLog.create.mockResolvedValue({});

    const req = createMockReq({
      admin: { adminId: 2 },
      params: { id: '3' },
      body: { newPassword: 'newpass123' }
    });
    const res = createMockRes();

    await adminController.changeAdminPassword(req, res);

    expect(hashPassword).toHaveBeenCalledWith('newpass123');
    expect(mockTargetAdmin.update).toHaveBeenCalledWith({ passwordHash: 'new_hashed_password' });
  });

  test('目标管理员不存在返回404', async () => {
    Admin.findByPk.mockResolvedValue(null);

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '999' },
      body: { newPassword: 'newpass123' }
    });
    const res = createMockRes();

    await adminController.changeAdminPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(formatResponse(404, '管理员不存在'));
  });

  test('请求参数验证失败 - 返回400', async () => {
    validationResult.mockReturnValue({
      isEmpty: () => false,
      array: () => [{ msg: '新密码不能为空' }]
    });

    const req = createMockReq({ body: {} });
    const res = createMockRes();

    await adminController.changeAdminPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '请求参数错误', {
      errors: [{ msg: '新密码不能为空' }]
    }));
  });

  test('服务器内部错误 - 返回500', async () => {
    Admin.findByPk.mockRejectedValue(new Error('DB error'));

    const req = createMockReq({
      admin: { adminId: 1 },
      params: { id: '2' },
      body: { newPassword: 'newpass123' }
    });
    const res = createMockRes();

    await adminController.changeAdminPassword(req, res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(formatResponse(500, '服务器内部错误'));
  });
});

describe('adminController.deleteAssessment - password branch coverage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('删除测评记录时不提供password - 覆盖!password分支', async () => {
    const req = createMockReq({
      params: { id: '1' },
      body: {}
    });
    const res = createMockRes();

    await adminController.deleteAssessment(req, res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(formatResponse(400, '请输入管理员密码'));
  });
});

describe('adminController.getAssessments - keyword filter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('带keyword参数查询测评记录 - 覆盖keyword分支', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockRows = [
      {
        id: 5, userId: 'uuid-5', version: 'child', score: 25,
        typeResult: 'interest_driven', isDeleted: false, createdAt: new Date(),
        user: { visitorId: 'visitor-5' },
        authCode: { code: 'E-TESTKEY555' }
      }
    ];
    Assessment.findAndCountAll.mockResolvedValue({ count: 1, rows: mockRows });

    const req = createMockReq({
      query: { keyword: 'E-TESTKEY555' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          [Op.or]: expect.arrayContaining([
            { userId: { [Op.like]: '%E-TESTKEY555%' } },
            { id: { [Op.like]: '%E-TESTKEY555%' } },
            { '$user.visitor_id$': { [Op.like]: '%E-TESTKEY555%' } },
            { '$authCode.code$': { [Op.like]: '%E-TESTKEY555%' } }
          ])
        })
      })
    );
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });
});

// ============================================================
// getAssessments - keyword filter branch coverage
// ============================================================
describe('adminController.getAssessments - keyword filter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    validationResult.mockReturnValue({ isEmpty: () => true, array: () => [] });
  });

  test('带keyword参数查询测评记录 - 覆盖keyword分支', async () => {
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin' });

    const mockRows = [
      {
        id: 5, userId: 'uuid-5', version: 'child', score: 25,
        typeResult: 'interest_driven', isDeleted: false, createdAt: new Date(),
        user: { visitorId: 'visitor-5' },
        authCode: { code: 'E-TESTKEY555' }
      }
    ];
    Assessment.findAndCountAll.mockResolvedValue({ count: 1, rows: mockRows });

    const req = createMockReq({
      query: { keyword: 'E-TESTKEY555' }
    });
    const res = createMockRes();

    await adminController.getAssessments(req, res);

    expect(Assessment.findAndCountAll).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          [Op.or]: expect.arrayContaining([
            { userId: { [Op.like]: '%E-TESTKEY555%' } },
            { id: { [Op.like]: '%E-TESTKEY555%' } },
            { '$user.visitor_id$': { [Op.like]: '%E-TESTKEY555%' } },
            { '$authCode.code$': { [Op.like]: '%E-TESTKEY555%' } }
          ])
        })
      })
    );
    expect(res.json).toHaveBeenCalled();
    const callArgs = res.json.mock.calls[0][0];
    expect(callArgs.code).toBe(0);
  });
});