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
    destroy: jest.fn()
  },
  AuditLog: {
    destroy: jest.fn()
  }
}));

jest.mock('sequelize', () => ({
  Op: {
    lt: Symbol('lt'),
    gte: Symbol('gte'),
    notIn: Symbol('notIn')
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

  test('updates assessments older than retention days and returns count', async () => {
    Assessment.update.mockResolvedValue([5]);

    const result = await logicalDeleteExpired();

    expect(Assessment.update).toHaveBeenCalledWith(
      { isDeleted: true, updatedAt: expect.any(Date) },
      {
        where: {
          isDeleted: false,
          createdAt: { [Op.lt]: expect.any(Date) }
        }
      }
    );
    expect(result).toEqual({ logicalDeleted: 5, cutoff: expect.any(Date) });
  });

  test('returns 0 when no records to update', async () => {
    Assessment.update.mockResolvedValue([0]);

    const result = await logicalDeleteExpired();

    expect(result).toEqual({ logicalDeleted: 0, cutoff: expect.any(Date) });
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
      where: { createdAt: { [Op.gte]: expect.any(Date) } },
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

  test('deletes audit logs older than 2 years', async () => {
    AuditLog.destroy.mockResolvedValue(15);

    const result = await cleanExpiredAuditLogs();

    expect(AuditLog.destroy).toHaveBeenCalledWith({
      where: { createdAt: { [Op.lt]: expect.any(Date) } }
    });
    expect(result).toEqual({ deletedAuditLogs: 15, cutoff: expect.any(Date) });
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
    Assessment.update.mockResolvedValue([5]);
    Assessment.destroy.mockResolvedValue(3);
    Assessment.findAll.mockResolvedValue([{ userId: 1 }]);
    User.destroy.mockResolvedValue(2);
    AuditLog.destroy.mockResolvedValue(10);

    const result = await runRetentionCleanup();

    expect(result).toEqual({
      logicalDelete: { logicalDeleted: 5, cutoff: expect.any(Date) },
      physicalDelete: { physicalDeleted: 3, cutoff: expect.any(Date) },
      userCleanup: { deletedUsers: 2, cutoff: expect.any(Date) },
      auditCleanup: { deletedAuditLogs: 10, cutoff: expect.any(Date) }
    });
    expect(Assessment.update).toHaveBeenCalledTimes(1);
    expect(Assessment.destroy).toHaveBeenCalledTimes(1);
    expect(Assessment.findAll).toHaveBeenCalledTimes(1);
    expect(User.destroy).toHaveBeenCalledTimes(1);
    expect(AuditLog.destroy).toHaveBeenCalledTimes(1);
  });

  test('handles all zeros when nothing to clean', async () => {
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
  test('uses default 30 when config.assessment.anonymousRetentionDays is undefined', async () => {
    jest.resetModules();
    jest.doMock('../models', () => ({
      Assessment: { update: jest.fn().mockResolvedValue([3]), destroy: jest.fn(), findAll: jest.fn() },
      User: { destroy: jest.fn() },
      AuditLog: { destroy: jest.fn() }
    }));
    jest.doMock('sequelize', () => ({
      Op: { lt: Symbol('lt'), gte: Symbol('gte'), notIn: Symbol('notIn') }
    }));
    jest.doMock('../config', () => ({
      assessment: { dailyLimit: 100 }
    }));

    const { logicalDeleteExpired } = require('../services/dataRetention');
    const result = await logicalDeleteExpired();
    expect(result).toEqual({ logicalDeleted: 3, cutoff: expect.any(Date) });

    jest.dontMock('../models');
    jest.dontMock('sequelize');
    jest.dontMock('../config');
  });
});