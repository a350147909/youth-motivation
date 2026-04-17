const { generateTokens, verifyToken, formatResponse, generateUUID, signVisitorToken, verifyVisitorToken } = require('../utils/helpers');

describe('JWT Token测试', () => {
  test('应能生成token', () => {
    const payload = { adminId: 1, username: 'admin' };
    const tokens = generateTokens(payload);
    
    expect(tokens).toBeDefined();
    expect(tokens.accessToken).toBeDefined();
    expect(tokens.refreshToken).toBeDefined();
    expect(typeof tokens.accessToken).toBe('string');
    expect(typeof tokens.refreshToken).toBe('string');
  });

  test('应能验证有效的accessToken', () => {
    const payload = { adminId: 1, username: 'admin' };
    const tokens = generateTokens(payload);
    const decoded = verifyToken(tokens.accessToken);
    
    expect(decoded).toBeDefined();
    expect(decoded.adminId).toBe(1);
    expect(decoded.username).toBe('admin');
  });

  test('应返回null对于无效token', () => {
    const result = verifyToken('invalid-token');
    expect(result).toBeNull();
  });

  test('应返回null对于过期token', () => {
    const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhZG1pbklkIjoxLCJ1c2VybmFtZSI6ImFkbWluIiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjE2MDAwMDAxMDB9.invalid_signature';
    const result = verifyToken(expiredToken);
    expect(result).toBeNull();
  });
});

describe('响应格式化测试', () => {
  test('成功响应格式', () => {
    const response = formatResponse(0, 'success', { id: 1 });
    expect(response.code).toBe(0);
    expect(response.message).toBe('success');
    expect(response.data).toEqual({ id: 1 });
  });

  test('错误响应格式', () => {
    const response = formatResponse(400, '参数错误');
    expect(response.code).toBe(400);
    expect(response.message).toBe('参数错误');
  });
});

describe('UUID生成测试', () => {
  test('应生成有效的UUID格式', () => {
    const uuid = generateUUID();
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  test('生成的UUID应唯一', () => {
    const uuids = new Set();
    for (let i = 0; i < 1000; i++) {
      uuids.add(generateUUID());
    }
    expect(uuids.size).toBe(1000);
  });
});

describe('访客Token测试', () => {
  test('应能生成访客token', () => {
    const visitorId = 'test-visitor-123';
    const token = signVisitorToken(visitorId);
    expect(token).toBeDefined();
    expect(typeof token).toBe('string');
  });

  test('应能验证有效的访客token并返回visitorId', () => {
    const visitorId = 'test-visitor-123';
    const token = signVisitorToken(visitorId);
    const result = verifyVisitorToken(token);
    expect(result).toBe(visitorId);
  });

  test('无效token应返回null', () => {
    const result = verifyVisitorToken('invalid-token');
    expect(result).toBeNull();
  });

  test('过期token应返回null', () => {
    const expiredToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ2aXNpdG9ySWQiOiJ0ZXN0IiwiaWF0IjoxNjAwMDAwMDAwLCJleHAiOjE2MDAwMDAxMDB9.invalid';
    const result = verifyVisitorToken(expiredToken);
    expect(result).toBeNull();
  });

  test('有效token但无visitorId时应返回null', () => {
    const { verifyVisitorToken: _verify } = require('../utils/helpers');
    const { generateTokens } = require('../utils/helpers');
    const tokens = generateTokens({ adminId: 1 });
    const result = _verify(tokens.accessToken);
    expect(result).toBeNull();
  });
});

describe('formatResponse边界测试', () => {
  test('data为undefined时不应包含data字段', () => {
    const response = formatResponse(0, 'success', undefined);
    expect(response).not.toHaveProperty('data');
  });

  test('data为null时不应包含data字段', () => {
    const response = formatResponse(0, 'success', null);
    expect(response).not.toHaveProperty('data');
  });

  test('data为0时应包含data字段', () => {
    const response = formatResponse(0, 'success', 0);
    expect(response.data).toBe(0);
  });

  test('data为空字符串时应包含data字段', () => {
    const response = formatResponse(0, 'success', '');
    expect(response.data).toBe('');
  });

  test('data为false时应包含data字段', () => {
    const response = formatResponse(0, 'success', false);
    expect(response.data).toBe(false);
  });

  test('只传两个参数时不应包含data字段', () => {
    const response = formatResponse(200, 'ok');
    expect(response).not.toHaveProperty('data');
  });
});
