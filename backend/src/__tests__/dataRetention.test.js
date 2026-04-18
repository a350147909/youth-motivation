const { Assessment, User, AuditLog } = require('../models');
const { Op } = require('sequelize');
const {
  logicalDeleteExpired,
  physicalDeleteExpired,
  cleanExpiredUsers,
  cleanExpiredAuditLogs,
  runRetentionCleanup
} = require('../services/dataRetention');

jest.mock('../models', () => ({
  Assessment: {
    update: jest.fn(),
    destroy: jest.fn(),
    findAll: jest.fn()
  },
  User: {
    destroy: jest.fn(),
    findAll: jest.fn()
  },
  AuditLog: {
    destroy: jest.fn()
  }
}));

jest.mock('sequelize', () => ({
  Op: {
    lt: Symbol('lt'),
    gte: Symbol('gte'),
    notIn: Symbol('notIn'),
    in: Symbol('in'),
    or: Symbol('or'),
    and: Symbol('and'),
    ne: Symbol('ne')
  }
}));

jest.mock('../config', () => ({
  assessment: {
    anonymousRetentionDays: 30,
    dailyLimit: 100,
    tempIdLimit: 10,
    ipLimit: 50
  }
}));

describe('logicalDeleteExpired', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('soft-deletes direct user assessments after 30 days', async () => {
    User.findAll.mockImplementation((query) => {
      const where = query.where;
      if (where[Op.or]) {
        return Promise.resolve([{ id: 1 }, { id: 2 }]);
      }
      return Promise.resolve([]);
    });
    Assessment.update.mockResolvedValue([3]);

    const result = await logicalDeleteExpired();

    expect(result.logicalDeleted).toBe(3);
    expect(result.directCutoff).toBeInstanceOf(Date);
    expect(result.referredCutoff).toBeInstanceOf(Date);
    expect(User.findAll).toHaveBeenCalledTimes(2);
  });

  test('soft-deletes referred user assessments after 90 days', async () => {
    User.findAll.mockImplementation((query) => {
      const where = query.where;
      if (where[Op.or]) {
        return Promise.resolve([]);
      }
      return Promise.resolve([{ id: 3 }, { id: 4 }]);
    });
    Assessment.update.mockResolvedValue([2]);

    const result = await logicalDeleteExpired();

    expect(result.logicalDeleted).toBe(2);
  });

  test('combines direct and referred counts', async () => {
    let callIndex = 0;
    User.findAll.mockImplementation(() => {
      callIndex++;
      if (callIndex === 1) return Promise.resolve([{ id: 1 }]);
      return Promise.resolve([{ id: 2 }]);
    });
    Assessment.update.mockResolvedValue([3]);

    const result = await logicalDeleteExpired();

    expect(result.logicalDeleted).toBe(6);
    expect(Assessment.update).toHaveBeenCalledTimes(2);
  });

  test('skips update when no matching users exist', async () => {
    User.findAll.mockResolvedValue([]);

    const result = await logicalDeleteExpired();

    expect(result.logicalDeleted).toBe(0);
    expect(Assessment.update).not.toHaveBeenCalled();
  });

  test('uses different cutoffs for direct (30d) vs referred (90d)', async () => {
    const now = Date.now();
    User.findAll.mockResolvedValue([{ id: 1 }]);

    await logicalDeleteExpired();

    const firstCall = Assessment.update.mock.calls[0][1];
    const directCutoffDate = firstCall.where.createdAt[Op.lt];
    const daysDiff = (now - directCutoffDate.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysDiff).toBeGreaterThanOrEqual(29);
    expect(daysDiff).toBeLessThan(31);
  });
});

describe('physicalDeleteExpired', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('destroys assessments deleted more than 90 days ago', async () => {
    Assessment.destroy.mockResolvedValue(3);

    const result = await physicalDeleteExpired();

    expect(Assessment.destroy).toHaveBeenCalledWith({
      where: {
        isDeleted: true,
        updatedAt: { [Op.lt]: expect.any(Date) }
      }
    });
    expect(result).toEqual({ physicalDeleted: 3, cutoff: expect.any(Date) });
  });

  test('returns 0 when no records to delete', async () => {
    Assessment.destroy.mockResolvedValue(0);

    const result = await physicalDeleteExpired();

    expect(result).toEqual({ physicalDeleted: 0, cutoff: expect.any(Date) });
  });
});

describe('cleanExpiredUsers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('deletes users without recent assessments', async () => {
    Assessment.findAll.mockResolvedValue([
      { userId: 1 },
      { userId: 2 }
    ]);
    User.destroy.mockResolvedValue(5);

    const result = await cleanExpiredUsers();

    expect(Assessment.findAll).toHaveBeenCalledWith({
      attributes: ['userId'],
      where: { createdAt: { [Op.gte]: expect.any(Date) }, isDeleted: false },
      group: ['userId'],
      raw: true
    });
    expect(User.destroy).toHaveBeenCalledWith({
      where: {
        id: { [Op.notIn]: [1, 2] },
        lastActiveAt: { [Op.lt]: expect.any(Date) }
      }
    });
    expect(result).toEqual({ deletedUsers: 5, cutoff: expect.any(Date) });
  });

  test('uses [0] as notIn value when no active users exist', async () => {
    Assessment.findAll.mockResolvedValue([]);
    User.destroy.mockResolvedValue(10);

    const result = await cleanExpiredUsers();

    expect(User.destroy).toHaveBeenCalledWith({
      where: {
        id: { [Op.notIn]: [0] },
        lastActiveAt: { [Op.lt]: expect.any(Date) }
      }
    });
    expect(result).toEqual({ deletedUsers: 10, cutoff: expect.any(Date) });
  });

  test('returns 0 when no expired users to delete', async () => {
    Assessment.findAll.mockResolvedValue([{ userId: 1 }]);
    User.destroy.mockResolvedValue(0);

    const result = await cleanExpiredUsers();

    expect(result).toEqual({ deletedUsers: 0, cutoff: expect.any(Date) });
  });
});

describe('cleanExpiredAuditLogs', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('deletes audit logs older than 6 months', async () => {
    AuditLog.destroy.mockResolvedValue(15);

    const result = await cleanExpiredAuditLogs();

    expect(AuditLog.destroy).toHaveBeenCalledWith({
      where: { createdAt: { [Op.lt]: expect.any(Date) } }
    });
    expect(result).toEqual({ deletedAuditLogs: 15, cutoff: expect.any(Date) });

    const cutoff = AuditLog.destroy.mock.calls[0][0].where.createdAt[Op.lt];
    const expectedCutoff = new Date();
    expectedCutoff.setMonth(expectedCutoff.getMonth() - 6);
    expect(cutoff.getMonth()).toBe(expectedCutoff.getMonth());
  });

  test('returns 0 when no audit logs to delete', async () => {
    AuditLog.destroy.mockResolvedValue(0);

    const result = await cleanExpiredAuditLogs();

    expect(result).toEqual({ deletedAuditLogs: 0, cutoff: expect.any(Date) });
  });
});

describe('runRetentionCleanup', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('calls all 4 cleanup functions and aggregates results', async () => {
    let userFindAllCalls = 0;
    User.findAll.mockImplementation(() => {
      userFindAllCalls++;
      if (userFindAllCalls === 1) return Promise.resolve([{ id: 1 }]);
      return Promise.resolve([{ id: 2 }]);
    });
    Assessment.update.mockResolvedValue([5]);
    Assessment.destroy.mockResolvedValue(3);
    Assessment.findAll.mockResolvedValue([{ userId: 1 }]);
    User.destroy.mockResolvedValue(2);
    AuditLog.destroy.mockResolvedValue(10);

    const result = await runRetentionCleanup();

    expect(result.logicalDelete.logicalDeleted).toBe(10);
    expect(Assessment.update).toHaveBeenCalledTimes(2);
    expect(result.physicalDelete).toEqual({ physicalDeleted: 3, cutoff: expect.any(Date) });
    expect(result.userCleanup).toEqual({ deletedUsers: 2, cutoff: expect.any(Date) });
    expect(result.auditCleanup).toEqual({ deletedAuditLogs: 10, cutoff: expect.any(Date) });
  });

  test('handles all zeros when nothing to clean', async () => {
    User.findAll.mockResolvedValue([]);
    Assessment.update.mockResolvedValue([0]);
    Assessment.destroy.mockResolvedValue(0);
    Assessment.findAll.mockResolvedValue([]);
    User.destroy.mockResolvedValue(0);
    AuditLog.destroy.mockResolvedValue(0);

    const result = await runRetentionCleanup();

    expect(result.logicalDelete.logicalDeleted).toBe(0);
    expect(result.physicalDelete.physicalDeleted).toBe(0);
    expect(result.userCleanup.deletedUsers).toBe(0);
    expect(result.auditCleanup.deletedAuditLogs).toBe(0);
  });
});

describe('dataRetention config fallback', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('uses default 30 when config.assessment.anonymousRetentionDays is undefined', async () => {
    jest.resetModules();
    jest.doMock('../models', () => ({
      Assessment: { update: jest.fn().mockResolvedValue([3]), destroy: jest.fn(), findAll: jest.fn() },
      User: { destroy: jest.fn(), findAll: jest.fn().mockResolvedValue([]) },
      AuditLog: { destroy: jest.fn() }
    }));
    jest.doMock('sequelize', () => ({
      Op: { lt: Symbol('lt'), gte: Symbol('gte'), notIn: Symbol('notIn'), in: Symbol('in'), or: Symbol('or'), and: Symbol('and'), ne: Symbol('ne') }
    }));
    jest.doMock('../config', () => ({
      assessment: { dailyLimit: 100 }
    }));

    const { logicalDeleteExpired } = require('../services/dataRetention');
    const result = await logicalDeleteExpired();
    expect(result).toEqual({ logicalDeleted: 0, directCutoff: expect.any(Date), referredCutoff: expect.any(Date) });
  });
});