const { getVersionName, getTypeName, getPortrait, versionCodeNames, versionKeyNames, typeNames, flatTypeNames, portraits } = require('../data/assessmentMeta');

describe('assessmentMeta 测试', () => {
  describe('getVersionName', () => {
    test('应返回版本代码对应的中文名称', () => {
      expect(getVersionName('E')).toBe('儿童版');
      expect(getVersionName('T')).toBe('青少年版');
      expect(getVersionName('P')).toBe('家长版');
      expect(getVersionName('C')).toBe('组合版');
    });

    test('应返回版本key对应的中文名称', () => {
      expect(getVersionName('child')).toBe('儿童版');
      expect(getVersionName('teen')).toBe('青少年版');
      expect(getVersionName('parent')).toBe('家长版');
    });

    test('未知版本应返回输入值作为fallback', () => {
      expect(getVersionName('unknown')).toBe('unknown');
      expect(getVersionName('X')).toBe('X');
      expect(getVersionName('')).toBe('');
    });
  });

  describe('getTypeName', () => {
    test('应返回正确的类型名称', () => {
      expect(getTypeName('child', 'task_driven')).toBe('任务驱动型探险家');
      expect(getTypeName('teen', 'interest_driven')).toBe('兴趣驱动型闯关者');
      expect(getTypeName('parent', 'coach')).toBe('教练支持型家长');
    });

    test('无效版本应返回type本身', () => {
      expect(getTypeName('invalid', 'task_driven')).toBe('task_driven');
    });

    test('无效类型应返回type本身', () => {
      expect(getTypeName('child', 'invalid')).toBe('invalid');
    });

    test('空参数应返回type本身', () => {
      expect(getTypeName(null, 'task_driven')).toBe('task_driven');
    });
  });

  describe('getPortrait', () => {
    test('应返回正确的肖像描述', () => {
      expect(getPortrait('task_driven')).toContain('路线执行者');
      expect(getPortrait('coach')).toContain('教练支持型');
    });

    test('无效类型应返回空字符串', () => {
      expect(getPortrait('invalid')).toBe('');
    });
  });

  describe('数据完整性', () => {
    test('versionCodeNames应包含4个版本', () => {
      expect(Object.keys(versionCodeNames)).toHaveLength(4);
    });

    test('versionKeyNames应包含3个版本', () => {
      expect(Object.keys(versionKeyNames)).toHaveLength(3);
    });

    test('typeNames应包含3个版本', () => {
      expect(Object.keys(typeNames)).toHaveLength(3);
    });

    test('flatTypeNames应包含7个类型', () => {
      expect(Object.keys(flatTypeNames)).toHaveLength(7);
    });

    test('portraits应包含7个类型描述', () => {
      expect(Object.keys(portraits)).toHaveLength(7);
    });
  });
});
