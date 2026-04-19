const { validateVisitorToken, validateAdminToken, requireSuperAdmin } = require('../middleware/auth');
const { verifyToken, verifyVisitorToken } = require('../utils/jwt');
const { User, Admin } = require('../models');

jest.mock('../utils/jwt', () => ({
  verifyToken: jest.fn(),
  verifyVisitorToken: jest.fn()
}));

jest.mock('../utils/helpers', () => ({
  formatResponse: jest.fn((code, message, data = null) => {
    const response = { code, message }
    if (data !== null) response.data = data
    return response
  })
}));

jest.mock('../models', () => ({
  User: { findOne: jest.fn() },
  Admin: { findByPk: jest.fn() }
}));

jest.mock('../config', () => ({}));

function createMocks(headers = {}) {
  const req = { headers };
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    }
  };
  const next = jest.fn();
  return { req, res, next };
}

describe('validateVisitorToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('缺少Authorization头 → 401 未提供认证Token', async () => {
    const { req, res, next } = createMocks();

    await validateVisitorToken(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('Authorization头无Bearer前缀 → 401 未提供认证Token', async () => {
    const { req, res, next } = createMocks({ authorization: 'Basic abc123' });

    await validateVisitorToken(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('有效Bearer token但用户不存在 → 401 无效的Token', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer test-visitor-id' });
    verifyVisitorToken.mockReturnValue(null);
    User.findOne.mockResolvedValue(null);

    await validateVisitorToken(req, res, next);

    expect(User.findOne).toHaveBeenCalledWith({ where: { visitorId: 'test-visitor-id' } });
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '无效的Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('有效Bearer token且用户存在 → 调用next，设置req.user和req.visitorId', async () => {
    const mockUser = { id: 1, visitorId: 'test-visitor-id' };
    const { req, res, next } = createMocks({ authorization: 'Bearer test-visitor-id' });
    verifyVisitorToken.mockReturnValue(null);
    User.findOne.mockResolvedValue(mockUser);

    await validateVisitorToken(req, res, next);

    expect(User.findOne).toHaveBeenCalledWith({ where: { visitorId: 'test-visitor-id' } });
    expect(req.user).toBe(mockUser);
    expect(req.visitorId).toBe('test-visitor-id');
    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  test('数据库异常 → 500 服务器内部错误', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer test-visitor-id' });
    verifyVisitorToken.mockReturnValue(null);
    User.findOne.mockRejectedValue(new Error('DB connection lost'));

    await validateVisitorToken(req, res, next);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ code: 500, message: '服务器内部错误' });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('validateAdminToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('缺少Authorization头 → 401 未提供认证Token', async () => {
    const { req, res, next } = createMocks();

    await validateAdminToken(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('Authorization头无Bearer前缀 → 401 未提供认证Token', async () => {
    const { req, res, next } = createMocks({ authorization: 'Basic abc123' });

    await validateAdminToken(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('无效或过期的token → 401 Token已过期或无效', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer invalid-token' });
    verifyToken.mockReturnValue(null);

    await validateAdminToken(req, res, next);

    expect(verifyToken).toHaveBeenCalledWith('invalid-token');
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: 'Token已过期或无效' });
    expect(next).not.toHaveBeenCalled();
  });

  test('有效token但管理员不存在 → 401 管理员账号无效', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer valid-token' });
    const decoded = { adminId: 99, username: 'ghost' };
    verifyToken.mockReturnValue(decoded);
    Admin.findByPk.mockResolvedValue(null);

    await validateAdminToken(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(99);
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '管理员账号无效' });
    expect(next).not.toHaveBeenCalled();
  });

  test('有效token但管理员已停用(isActive=0) → 401 管理员账号无效', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer valid-token' });
    const decoded = { adminId: 2, username: 'disabled-admin' };
    verifyToken.mockReturnValue(decoded);
    Admin.findByPk.mockResolvedValue({ id: 2, username: 'disabled-admin', isActive: 0 });

    await validateAdminToken(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(2);
    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '管理员账号无效' });
    expect(next).not.toHaveBeenCalled();
  });

  test('有效token且管理员活跃 → 调用next，设置req.admin为decoded', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer valid-token' });
    const decoded = { adminId: 1, username: 'admin' };
    verifyToken.mockReturnValue(decoded);
    Admin.findByPk.mockResolvedValue({ id: 1, username: 'admin', isActive: 1 });

    await validateAdminToken(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(1);
    expect(req.admin).toEqual(decoded);
    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  test('数据库异常 → 500 服务器内部错误', async () => {
    const { req, res, next } = createMocks({ authorization: 'Bearer valid-token' });
    verifyToken.mockReturnValue({ adminId: 1, username: 'admin' });
    Admin.findByPk.mockRejectedValue(new Error('DB connection lost'));

    await validateAdminToken(req, res, next);

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ code: 500, message: '服务器内部错误' });
    expect(next).not.toHaveBeenCalled();
  });
});

describe('requireSuperAdmin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('管理员是超级管理员 → 调用next', async () => {
    const req = { admin: { adminId: 1 } };
    const { res, next } = createMocks();
    Admin.findByPk.mockResolvedValue({ id: 1, isSuperAdmin: true });

    await requireSuperAdmin(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(1);
    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  test('管理员不存在 → 403 权限不足', async () => {
    const req = { admin: { adminId: 99 } };
    const { res, next } = createMocks();
    Admin.findByPk.mockResolvedValue(null);

    await requireSuperAdmin(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(99);
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ code: 403, message: '权限不足，仅超级管理员可执行此操作' });
    expect(next).not.toHaveBeenCalled();
  });

  test('管理员不是超级管理员 → 403 权限不足', async () => {
    const req = { admin: { adminId: 2 } };
    const { res, next } = createMocks();
    Admin.findByPk.mockResolvedValue({ id: 2, isSuperAdmin: false });

    await requireSuperAdmin(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(2);
    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ code: 403, message: '权限不足，仅超级管理员可执行此操作' });
    expect(next).not.toHaveBeenCalled();
  });

  test('数据库异常 → 500 服务器内部错误', async () => {
    const req = { admin: { adminId: 1 } };
    const { res, next } = createMocks();
    Admin.findByPk.mockRejectedValue(new Error('DB connection lost'));

    await requireSuperAdmin(req, res, next);

    expect(Admin.findByPk).toHaveBeenCalledWith(1);
    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({ code: 500, message: '服务器内部错误' });
    expect(next).not.toHaveBeenCalled();
  });
});