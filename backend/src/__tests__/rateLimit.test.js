const { rateLimit } = require('express-rate-limit');
const { RateLimit: RateLimitModel } = require('../models');
const config = require('../config');
const { HTTP_STATUS } = require('../constants');
const {
  generalLimiter,
  authCodeLimiter,
  submitAssessmentLimiter,
  adminLoginLimiter,
  tempIdIpLimiter,
  checkDailyLimit,
  dailyDeviceLimiter
} = require('../middleware/rateLimit');

jest.mock('express-rate-limit', () => {
  const mockFn = jest.fn(() => jest.fn());
  return {
    rateLimit: mockFn,
    ipKeyGenerator: jest.fn((req, ip) => ip)
  };
});

jest.mock('../models', () => ({
  RateLimit: {
    findOne: jest.fn(),
    create: jest.fn()
  }
}));

jest.mock('../config', () => ({
  rateLimit: {
    windowMs: 60 * 1000,
    max: 60,
    authCode: {
      windowMs: 60 * 1000,
      max: 30
    },
    submitAssessment: {
      windowMs: 24 * 60 * 60 * 1000,
      max: 100
    },
    adminLogin: {
      windowMs: 5 * 60 * 1000,
      max: 5
    },
    tempIdIp: {
      windowMs: 24 * 60 * 60 * 1000,
      max: 50
    }
  },
  assessment: {
    dailyLimit: 100,
    tempIdLimit: 10,
    ipLimit: 50,
    anonymousRetentionDays: 30
  }
}));

function createMockRes() {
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
  return res;
}

function flushPromises() {
  return new Promise(resolve => setImmediate(resolve));
}

describe('rateLimit exports', () => {
  test('generalLimiter is a function from express-rate-limit', () => {
    expect(typeof generalLimiter).toBe('function');
  });

  test('authCodeLimiter is a function from express-rate-limit', () => {
    expect(typeof authCodeLimiter).toBe('function');
  });

  test('submitAssessmentLimiter is a function from express-rate-limit', () => {
    expect(typeof submitAssessmentLimiter).toBe('function');
  });

  test('adminLoginLimiter is a function from express-rate-limit', () => {
    expect(typeof adminLoginLimiter).toBe('function');
  });

  test('tempIdIpLimiter is a function from express-rate-limit', () => {
    expect(typeof tempIdIpLimiter).toBe('function');
  });

  test('express-rate-limit was called 5 times for 5 limiters', () => {
    expect(rateLimit).toHaveBeenCalledTimes(5);
  });

  test('generalLimiter uses config.rateLimit values', () => {
    const call = rateLimit.mock.calls[0][0];
    expect(call.windowMs).toBe(config.rateLimit.windowMs);
    expect(call.limit).toBe(config.rateLimit.max);
    expect(call.standardHeaders).toBe(true);
    expect(call.legacyHeaders).toBe(false);
  });

  test('authCodeLimiter has max 30 and windowMs 60000', () => {
    const call = rateLimit.mock.calls[1][0];
    expect(call.windowMs).toBe(60 * 1000);
    expect(call.limit).toBe(30);
  });

  test('submitAssessmentLimiter has max 100 and windowMs 86400000', () => {
    const call = rateLimit.mock.calls[2][0];
    expect(call.windowMs).toBe(24 * 60 * 60 * 1000);
    expect(call.limit).toBe(100);
  });

  test('adminLoginLimiter has max 5 and windowMs 300000', () => {
    const call = rateLimit.mock.calls[3][0];
    expect(call.windowMs).toBe(5 * 60 * 1000);
    expect(call.limit).toBe(5);
    expect(call.skipSuccessfulRequests).toBe(true);
  });

  test('tempIdIpLimiter uses config.assessment.ipLimit', () => {
    const call = rateLimit.mock.calls[4][0];
    expect(call.windowMs).toBe(24 * 60 * 60 * 1000);
    expect(call.limit).toBe(config.assessment.ipLimit);
  });

  test('tempIdIpLimiter falls back to config.rateLimit.tempIdIp.max when ipLimit undefined', () => {
    jest.resetModules();
    jest.doMock('../config', () => ({
      rateLimit: {
        windowMs: 60 * 1000,
        max: 60,
        authCode: { windowMs: 60 * 1000, max: 30 },
        submitAssessment: { windowMs: 24 * 60 * 60 * 1000, max: 100 },
        adminLogin: { windowMs: 5 * 60 * 1000, max: 5 },
        tempIdIp: { windowMs: 24 * 60 * 60 * 1000, max: 50 }
      },
      assessment: { dailyLimit: 100, tempIdLimit: 10 }
    }));
    jest.doMock('express-rate-limit', () => {
      const mockFn = jest.fn(() => jest.fn());
      return { rateLimit: mockFn, ipKeyGenerator: jest.fn((req, ip) => ip) };
    });

    const { rateLimit: mockedRateLimit } = require('express-rate-limit');
    require('../middleware/rateLimit');
    const call = mockedRateLimit.mock.calls.find(c => c[0].keyGenerator);
    const tempIdIpCall = mockedRateLimit.mock.calls[4] || call;
    expect(tempIdIpCall[0].limit).toBe(50);

    jest.dontMock('../config');
    jest.dontMock('express-rate-limit');
  });

  test('generalLimiter keyGenerator uses req.ip', () => {
    const call = rateLimit.mock.calls[0][0];
    const req = { ip: '1.2.3.4' };
    expect(call.keyGenerator(req)).toBe('1.2.3.4');
  });

  test('generalLimiter keyGenerator falls back to remoteAddress', () => {
    const call = rateLimit.mock.calls[0][0];
    const req = { ip: undefined, connection: { remoteAddress: '5.6.7.8' } };
    expect(call.keyGenerator(req)).toBe('5.6.7.8');
  });

  test('submitAssessmentLimiter keyGenerator uses authorization header', () => {
    const call = rateLimit.mock.calls[2][0];
    const req = { headers: { authorization: 'Bearer visitor-123' } };
    expect(call.keyGenerator(req)).toBe('submit_visitor-123');
  });

  test('submitAssessmentLimiter keyGenerator falls back to ip', () => {
    const call = rateLimit.mock.calls[2][0];
    const req = { headers: {}, ip: '1.2.3.4' };
    expect(call.keyGenerator(req)).toBe('submit_1.2.3.4');
  });

  test('adminLoginLimiter keyGenerator prefixes with login_', () => {
    const call = rateLimit.mock.calls[3][0];
    const req = { ip: '9.8.7.6' };
    expect(call.keyGenerator(req)).toBe('login_9.8.7.6');
  });

  test('tempIdIpLimiter keyGenerator prefixes with tempip_', () => {
    const call = rateLimit.mock.calls[4][0];
    const req = { ip: '3.4.5.6' };
    expect(call.keyGenerator(req)).toBe('tempip_3.4.5.6');
  });

  test('authCodeLimiter keyGenerator falls back to remoteAddress', () => {
    const call = rateLimit.mock.calls[1][0];
    const req = { ip: undefined, connection: { remoteAddress: '7.8.9.0' } };
    expect(call.keyGenerator(req)).toBe('7.8.9.0');
  });
});

describe('checkDailyLimit', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('creates new record when not found and allows request', async () => {
    RateLimitModel.findOne.mockResolvedValue(null);
    const createdRecord = { count: 0, update: jest.fn().mockResolvedValue(true) };
    RateLimitModel.create.mockResolvedValue(createdRecord);

    const result = await checkDailyLimit('visitor', 'device-1', 100);

    expect(RateLimitModel.findOne).toHaveBeenCalledWith({
      where: { keyType: 'visitor', keyValue: 'device-1' }
    });
    expect(RateLimitModel.create).toHaveBeenCalled();
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(99);
  });

  test('allows request when count is under limit', async () => {
    const mockRecord = {
      count: 50,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const result = await checkDailyLimit('visitor', 'device-1', 100);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(49);
    expect(mockRecord.update).toHaveBeenCalledWith({ count: 51 });
  });

  test('blocks request when count is at limit', async () => {
    const mockRecord = {
      count: 100,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const result = await checkDailyLimit('visitor', 'device-1', 100);

    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
    expect(mockRecord.update).not.toHaveBeenCalled();
  });

  test('resets count when resetAt is in the past', async () => {
    const pastDate = new Date(Date.now() - 86400000);
    const mockRecord = {
      count: 100,
      resetAt: pastDate,
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const result = await checkDailyLimit('visitor', 'device-1', 100);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(99);
    expect(mockRecord.update).toHaveBeenCalledTimes(2);
    expect(mockRecord.update).toHaveBeenNthCalledWith(1, { count: 0, resetAt: expect.any(Date) });
    expect(mockRecord.update).toHaveBeenNthCalledWith(2, { count: 1 });
  });

  test('allows request on database error', async () => {
    RateLimitModel.findOne.mockRejectedValue(new Error('DB error'));

    const result = await checkDailyLimit('visitor', 'device-1', 100);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(100);
  });

  test('allows request on database error during create', async () => {
    RateLimitModel.findOne.mockResolvedValue(null);
    RateLimitModel.create.mockRejectedValue(new Error('DB create error'));

    const result = await checkDailyLimit('visitor', 'device-1', 100);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(100);
  });
});

describe('dailyDeviceLimiter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns 401 when no visitorId provided', () => {
    const req = { headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 401 when visitorId is empty string', () => {
    const req = { visitorId: '', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('visitor under limit passes through', async () => {
    const mockRecord = {
      count: 50,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const req = { visitorId: 'visitor-123', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  test('visitor at limit returns 429', async () => {
    const mockRecord = {
      count: 100,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const req = { visitorId: 'visitor-123', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(res.statusCode).toBe(429);
    expect(res.body).toEqual({
      code: 429,
      message: '今日测评次数已达上限，请明天再试'
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('temp ID: both IP and temp checks pass', async () => {
    const ipRecord = {
      count: 10,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    const tempRecord = {
      count: 3,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne
      .mockResolvedValueOnce(ipRecord)
      .mockResolvedValueOnce(tempRecord);

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(next).toHaveBeenCalled();
    expect(res.statusCode).toBe(200);
  });

  test('temp ID: IP blocked returns 429', async () => {
    const ipRecord = {
      count: 50,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    const tempRecord = {
      count: 3,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    RateLimitModel.findOne
      .mockResolvedValueOnce(ipRecord)
      .mockResolvedValueOnce(tempRecord);

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(res.statusCode).toBe(429);
    expect(res.body).toEqual({
      code: 429,
      message: '今日测评次数已达上限，请明天再试'
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('temp ID: temp session blocked returns 429', async () => {
    const ipRecord = {
      count: 10,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    const tempRecord = {
      count: 10,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    RateLimitModel.findOne
      .mockResolvedValueOnce(ipRecord)
      .mockResolvedValueOnce(tempRecord);

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(res.statusCode).toBe(429);
    expect(res.body).toEqual({
      code: 429,
      message: '当前会话测评次数已达上限'
    });
    expect(next).not.toHaveBeenCalled();
  });

  test('temp ID: DB error on IP check passes through', async () => {
    RateLimitModel.findOne
      .mockRejectedValueOnce(new Error('DB error'))
      .mockResolvedValueOnce({
        count: 3,
        resetAt: new Date(Date.now() + 86400000),
        update: jest.fn().mockResolvedValue(true)
      });

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(next).toHaveBeenCalled();
  });

  test('temp ID: DB error on temp check passes through', async () => {
    RateLimitModel.findOne
      .mockResolvedValueOnce({
        count: 10,
        resetAt: new Date(Date.now() + 86400000),
        update: jest.fn().mockResolvedValue(true)
      })
      .mockRejectedValueOnce(new Error('DB error'));

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(next).toHaveBeenCalled();
  });

  test('visitor: DB error passes through', async () => {
    RateLimitModel.findOne.mockRejectedValue(new Error('DB error'));

    const req = { visitorId: 'visitor-123', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(next).toHaveBeenCalled();
  });

  test('returns 401 when visitorId not on req', async () => {
    const req = { headers: { authorization: 'Bearer header-visitor-1' } };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);

    expect(res.statusCode).toBe(401);
    expect(res.body).toEqual({ code: 401, message: '未提供认证Token' });
    expect(next).not.toHaveBeenCalled();
  });

  test('temp ID uses ip from connection.remoteAddress fallback', async () => {
    const ipRecord = {
      count: 0,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    const tempRecord = {
      count: 0,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne
      .mockResolvedValueOnce(ipRecord)
      .mockResolvedValueOnce(tempRecord);

    const req = {
      visitorId: 'temp_xyz',
      ip: undefined,
      connection: { remoteAddress: '10.0.0.1' },
      headers: {}
    };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(RateLimitModel.findOne).toHaveBeenCalledWith({
      where: { keyType: 'ip', keyValue: '10.0.0.1' }
    });
    expect(next).toHaveBeenCalled();
  });

  test('visitor: error thrown by res.status in normal flow is caught and returns 500', async () => {
    const mockRecord = {
      count: 100,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const req = { visitorId: 'visitor-123', headers: {} };
    const res = createMockRes();
    jest.spyOn(res, 'status').mockImplementation((code) => {
      if (code === HTTP_STATUS.TOO_MANY_REQUESTS) throw new Error('status error');
      res.statusCode = code;
      return res;
    });
    const next = jest.fn();

    await dailyDeviceLimiter(req, res, next);

    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.TOO_MANY_REQUESTS);
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.INTERNAL_SERVER_ERROR);
    expect(next).not.toHaveBeenCalled();
  });

  test('temp ID: error thrown by res.status in normal flow is caught and returns 500', async () => {
    const ipRecord = {
      count: 50,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    const tempRecord = {
      count: 3,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn()
    };
    RateLimitModel.findOne
      .mockResolvedValueOnce(ipRecord)
      .mockResolvedValueOnce(tempRecord);

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    jest.spyOn(res, 'status').mockImplementation((code) => {
      if (code === HTTP_STATUS.TOO_MANY_REQUESTS) throw new Error('status error');
      res.statusCode = code;
      return res;
    });
    const next = jest.fn();

    await dailyDeviceLimiter(req, res, next);

    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.TOO_MANY_REQUESTS);
    expect(res.status).toHaveBeenCalledWith(HTTP_STATUS.INTERNAL_SERVER_ERROR);
    expect(next).not.toHaveBeenCalled();
  });

  test('visitor uses dailyLimit fallback when config missing', async () => {
    const originalDailyLimit = config.assessment.dailyLimit;
    config.assessment.dailyLimit = undefined;

    const mockRecord = {
      count: 50,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne.mockResolvedValue(mockRecord);

    const req = { visitorId: 'visitor-123', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(RateLimitModel.findOne).toHaveBeenCalledWith({
      where: { keyType: 'visitor', keyValue: 'visitor-123' }
    });
    expect(next).toHaveBeenCalled();

    config.assessment.dailyLimit = originalDailyLimit;
  });

  test('temp ID uses ipLimit and tempIdLimit fallbacks when config missing', async () => {
    const originalIpLimit = config.assessment.ipLimit;
    const originalTempIdLimit = config.assessment.tempIdLimit;
    config.assessment.ipLimit = undefined;
    config.assessment.tempIdLimit = undefined;

    const ipRecord = {
      count: 0,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    const tempRecord = {
      count: 0,
      resetAt: new Date(Date.now() + 86400000),
      update: jest.fn().mockResolvedValue(true)
    };
    RateLimitModel.findOne
      .mockResolvedValueOnce(ipRecord)
      .mockResolvedValueOnce(tempRecord);

    const req = { visitorId: 'temp_abc123', ip: '1.2.3.4', headers: {} };
    const res = createMockRes();
    const next = jest.fn();

    dailyDeviceLimiter(req, res, next);
    await flushPromises();

    expect(RateLimitModel.findOne).toHaveBeenCalledWith({
      where: { keyType: 'ip', keyValue: '1.2.3.4' }
    });
    expect(RateLimitModel.findOne).toHaveBeenCalledWith({
      where: { keyType: 'temp', keyValue: 'temp_abc123' }
    });
    expect(next).toHaveBeenCalled();

    config.assessment.ipLimit = originalIpLimit;
    config.assessment.tempIdLimit = originalTempIdLimit;
  });
});

describe('tempIdIpLimiter config fallback', () => {
  it('uses default 50 when config.assessment.ipLimit is undefined', () => {
    jest.isolateModules(() => {
      jest.mock('express-rate-limit', () => {
        const mockFn = jest.fn((opts) => opts);
        return {
          rateLimit: mockFn,
          ipKeyGenerator: jest.fn((req, ip) => ip)
        };
      });
      jest.mock('../config', () => ({
        rateLimit: { windowMs: 60000, max: 60 },
        assessment: { tempIdLimit: 10 }
      }));
      jest.mock('../models', () => ({}));

      const { rateLimit: isolatedRateLimit } = require('express-rate-limit');
      require('../middleware/rateLimit');
      const callArgs = isolatedRateLimit.mock.calls;
      const tempIdCall = callArgs.find(c => c[0].windowMs === 24 * 60 * 60 * 1000 && c[0].limit === 50);
      expect(tempIdCall).toBeDefined();
      expect(tempIdCall[0].limit).toBe(50);
    });
  });
});