const { calculateChildResult, calculateTeenResult, calculateParentResult } = require('../services/scoringService')
const { generateAuthCode } = require('../utils/helpers')
const { hashPassword, verifyPassword } = require('../utils/crypto')
const { generateReport } = require('../services/reportService')
const { formatResponse } = require('../utils/helpers')
const { generateTokens, verifyToken } = require('../utils/jwt')

describe('计分逻辑测试', () => {
  describe('儿童版计分 (15题)', () => {
    test('全部选A应为任务驱动型, 分数17', () => {
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'A';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(17);
      expect(result.type).toBe('task_driven');
      expect(result.typeName).toBe('任务驱动型探险家');
    });

    test('全部选B应为兴趣驱动型, 分数31', () => {
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'B';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(31);
      expect(result.type).toBe('interest_driven');
      expect(result.typeName).toBe('兴趣驱动型探险家');
    });

    test('全部选C应为价值驱动型, 分数42', () => {
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'C';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(42);
      expect(result.type).toBe('value_driven');
      expect(result.typeName).toBe('价值驱动型探险家');
    });

    test('第4题特殊计分: A=3, B=2, C=1', () => {
      expect(calculateChildResult({ 4: 'A' }).score).toBe(3);
      expect(calculateChildResult({ 4: 'B' }).score).toBe(2);
      expect(calculateChildResult({ 4: 'C' }).score).toBe(1);
    });

    test('第5题特殊计分: A=1, B=3, C=2', () => {
      expect(calculateChildResult({ 5: 'A' }).score).toBe(1);
      expect(calculateChildResult({ 5: 'B' }).score).toBe(3);
      expect(calculateChildResult({ 5: 'C' }).score).toBe(2);
    });

    test('边界值测试: 17分应为任务驱动型', () => {
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'A';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(17);
      expect(result.type).toBe('task_driven');
    });

    test('边界值测试: 25分应为任务驱动型 (上界)', () => {
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'A';
      answers[1] = 'C'; answers[2] = 'C'; answers[3] = 'C'; answers[6] = 'C';
      // Q1C=3, Q2C=3, Q3C=3, Q4A=3, Q5A=1, Q6C=3, Q7A=1..Q15A=1 => 3+3+3+3+1+3+1+1+1+1+1+1+1+1+1=25
      const result = calculateChildResult(answers);
      expect(result.score).toBe(25);
      expect(result.type).toBe('task_driven');
    });

    test('边界值测试: 26分应为兴趣驱动型 (下界)', () => {
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'A';
      answers[1] = 'B'; answers[2] = 'B'; answers[3] = 'B';
      answers[5] = 'B'; answers[6] = 'B'; answers[7] = 'B';
      answers[8] = 'B'; answers[9] = 'B';
      // Q1B=2,Q2B=2,Q3B=2,Q4A=3,Q5B=3,Q6B=2,Q7B=2,Q8B=2,Q9B=2,Q10A=1..Q15A=1 => 2+2+2+3+3+2+2+2+2+1+1+1+1+1+1=26
      const result = calculateChildResult(answers);
      expect(result.score).toBe(26);
      expect(result.type).toBe('interest_driven');
    });

    test('边界值测试: 35分应为兴趣驱动型 (上界)', () => {
      // All-B=31. Change Q6,Q7,Q8 from B(2) to C(3): +3 => 34. Change Q4 from B(2) to A(3): +1 => 35
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'B';
      answers[4] = 'A';
      answers[6] = 'C';
      answers[7] = 'C';
      answers[8] = 'C';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(35);
      expect(result.type).toBe('interest_driven');
    });

    test('边界值测试: 36分应为价值驱动型 (下界)', () => {
      // All-B=31. Change Q6,Q7,Q8,Q9,Q10 from B(2) to C(3): +5 => 36
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'B';
      answers[6] = 'C';
      answers[7] = 'C';
      answers[8] = 'C';
      answers[9] = 'C';
      answers[10] = 'C';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(36);
      expect(result.type).toBe('value_driven');
    });

    test('边界值测试: 15分应为任务驱动型 (下限边界)', () => {
      // All A's=17, but Q4=C instead of A: 17-3+1=15
      const answers = { 1: 'A', 2: 'A', 3: 'A', 4: 'C', 5: 'A', 6: 'A', 7: 'A', 8: 'A', 9: 'A', 10: 'A', 11: 'A', 12: 'A', 13: 'A', 14: 'A', 15: 'A' };
      const result = calculateChildResult(answers);
      expect(result.score).toBe(15);
      expect(result.type).toBe('task_driven');
    });

    test('边界值测试: 45分应为价值驱动型 (上限边界)', () => {
      // All C except Q4=A(3), Q5=B(3): 13*3 + 3 + 3 = 45
      const answers = {};
      for (let i = 1; i <= 15; i++) answers[i] = 'C';
      answers[4] = 'A';
      answers[5] = 'B';
      const result = calculateChildResult(answers);
      expect(result.score).toBe(45);
      expect(result.type).toBe('value_driven');
    });

    test('空答案应得0分', () => {
      const result = calculateChildResult({});
      expect(result.score).toBe(0);
      expect(result.type).toBe('task_driven');
    });

    test('部分答案应正确计分', () => {
      const answers = { 1: 'A', 2: 'B', 3: 'C' };
      const result = calculateChildResult(answers);
      expect(result.score).toBe(1 + 2 + 3);
    });
  });

  describe('青少年版计分 (10题)', () => {
    test('全部选A应为任务驱动型, 分数10', () => {
      const answers = {};
      for (let i = 1; i <= 10; i++) answers[i] = 'A';
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(10);
      expect(result.type).toBe('task_driven');
      expect(result.typeName).toBe('任务驱动型闯关者');
    });

    test('全部选C应为价值驱动型, 分数30', () => {
      const answers = {};
      for (let i = 1; i <= 10; i++) answers[i] = 'C';
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(30);
      expect(result.type).toBe('value_driven');
      expect(result.typeName).toBe('价值驱动型闯关者');
    });

    test('边界值: 15分应为任务驱动型', () => {
      const answers = {};
      for (let i = 1; i <= 10; i++) answers[i] = 'A';
      answers[1] = 'B'; answers[2] = 'B'; answers[3] = 'B'; answers[4] = 'B'; answers[5] = 'B';
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(15);
      expect(result.type).toBe('task_driven');
    });

    test('边界值: 16分应为任务驱动型 (PRD: ≤16)', () => {
      const answers = {};
      for (let i = 1; i <= 10; i++) answers[i] = 'A';
      answers[1] = 'B'; answers[2] = 'B'; answers[3] = 'B'; answers[4] = 'B'; answers[5] = 'B'; answers[6] = 'B';
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(16);
      expect(result.type).toBe('task_driven');
    });

    test('边界值: 17分应为兴趣驱动型 (下界)', () => {
      const answers = {};
      for (let i = 1; i <= 10; i++) answers[i] = 'A';
      answers[1] = 'B'; answers[2] = 'B'; answers[3] = 'B'; answers[4] = 'B'; answers[5] = 'B'; answers[6] = 'B'; answers[7] = 'B';
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(17);
      expect(result.type).toBe('interest_driven');
      expect(result.typeName).toBe('兴趣驱动型闯关者');
    });

    test('边界值: 23分应为兴趣驱动型 (上界)', () => {
      // 3A+1B+6C = 3+2+18 = 23
      const answers = { 1: 'C', 2: 'C', 3: 'C', 4: 'C', 5: 'C', 6: 'C', 7: 'B', 8: 'A', 9: 'A', 10: 'A' };
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(23);
      expect(result.type).toBe('interest_driven');
    });

    test('边界值: 24分应为价值驱动型 (下界)', () => {
      // 2A+2B+6C = 2+4+18 = 24
      const answers = { 1: 'C', 2: 'C', 3: 'C', 4: 'C', 5: 'C', 6: 'C', 7: 'B', 8: 'B', 9: 'A', 10: 'A' };
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(24);
      expect(result.type).toBe('value_driven');
    });

    test('空答案应得0分', () => {
      const result = calculateTeenResult({});
      expect(result.score).toBe(0);
      expect(result.type).toBe('task_driven');
    });

    test('全部选B应为兴趣驱动型, 分数20', () => {
      const answers = {};
      for (let i = 1; i <= 10; i++) answers[i] = 'B';
      const result = calculateTeenResult(answers);
      expect(result.score).toBe(20);
      expect(result.type).toBe('interest_driven');
    });
  });

  describe('家长版计分 (8题) - PRD每题不同映射', () => {
    test('全部选A: Q4A=supervisor,Q5A=supervisor,Q6A=laissez_faire,Q7A=supervisor,Q8A=supervisor,Q9A=emotional,Q10A=supervisor,Q11A=supervisor → supervisor=6,emotional=1,laissez_faire=1', () => {
      const answers = {};
      for (let i = 4; i <= 11; i++) answers[i] = 'A';
      const result = calculateParentResult(answers);
      expect(result.type).toBe('supervisor');
      expect(result.typeName).toBe('监工型家长');
      expect(result.scores.supervisor).toBe(6);
      expect(result.scores.emotional).toBe(1);
      expect(result.scores.coach).toBe(0);
      expect(result.scores.laissez_faire).toBe(1);
    });

    test('全部选B: Q4B=emotional,Q5B=coach,Q6B=supervisor,Q7B=emotional,Q8B=laissez_faire,Q9B=emotional,Q10B=supervisor,Q11B=emotional → supervisor=2,emotional=4,coach=1,laissez_faire=1', () => {
      const answers = {};
      for (let i = 4; i <= 11; i++) answers[i] = 'B';
      const result = calculateParentResult(answers);
      expect(result.type).toBe('emotional');
      expect(result.typeName).toBe('悲情型家长');
      expect(result.scores.supervisor).toBe(2);
      expect(result.scores.emotional).toBe(4);
      expect(result.scores.coach).toBe(1);
      expect(result.scores.laissez_faire).toBe(1);
    });

    test('全部选C: Q4C=coach,Q5C=laissez_faire,Q6C=coach,Q7C=laissez_faire,Q8C=coach,Q9C=coach,Q10C=coach,Q11C=supervisor → coach≥5 强制为coach类型', () => {
      const answers = {};
      for (let i = 4; i <= 11; i++) answers[i] = 'C';
      const result = calculateParentResult(answers);
      expect(result.type).toBe('coach');
      expect(result.typeName).toBe('教练支持型家长');
      expect(result.scores.supervisor).toBe(1);
      expect(result.scores.coach).toBe(5);
      expect(result.scores.laissez_faire).toBe(2);
    });

    test('全部选D: Q4D=supervisor,Q5D=coach,Q6D=laissez_faire,Q7D=coach,Q8D=supervisor,Q9D=laissez_faire,Q10D=laissez_faire,Q11D=emotional → laissez_faire=3最高', () => {
      const answers = {};
      for (let i = 4; i <= 11; i++) answers[i] = 'D';
      const result = calculateParentResult(answers);
      expect(result.type).toBe('laissez_faire');
      expect(result.typeName).toBe('放任无力型家长');
      expect(result.scores.supervisor).toBe(2);
      expect(result.scores.emotional).toBe(1);
      expect(result.scores.coach).toBe(2);
      expect(result.scores.laissez_faire).toBe(3);
    });

    test('PRD每题映射验证: Q4-A应得supervisor', () => {
      const result = calculateParentResult({ 4: 'A' });
      expect(result.scores.supervisor).toBe(1);
      expect(result.scores.emotional).toBe(0);
      expect(result.scores.coach).toBe(0);
      expect(result.scores.laissez_faire).toBe(0);
    });

    test('PRD每题映射验证: Q4-D应得supervisor (D=监工型)', () => {
      const result = calculateParentResult({ 4: 'D' });
      expect(result.scores.supervisor).toBe(1);
      expect(result.type).toBe('supervisor');
    });

    test('PRD每题映射验证: Q5-B应得coach (B=教练支持型)', () => {
      const result = calculateParentResult({ 5: 'B' });
      expect(result.scores.coach).toBe(1);
    });

    test('PRD每题映射验证: Q6-A应得laissez_faire (A=放任无力型)', () => {
      const result = calculateParentResult({ 6: 'A' });
      expect(result.scores.laissez_faire).toBe(1);
    });

    test('PRD每题映射验证: Q7-C应得laissez_faire (C=放任无力型)', () => {
      const result = calculateParentResult({ 7: 'C' });
      expect(result.scores.laissez_faire).toBe(1);
    });

    test('PRD每题映射验证: Q8-B应得laissez_faire (B=放任无力型)', () => {
      const result = calculateParentResult({ 8: 'B' });
      expect(result.scores.laissez_faire).toBe(1);
    });

    test('PRD每题映射验证: Q9-A应得emotional (A=悲情型)', () => {
      const result = calculateParentResult({ 9: 'A' });
      expect(result.scores.emotional).toBe(1);
    });

    test('PRD每题映射验证: Q10-D应得laissez_faire (D=放任无力型)', () => {
      const result = calculateParentResult({ 10: 'D' });
      expect(result.scores.laissez_faire).toBe(1);
    });

    test('PRD每题映射验证: Q11-C应得supervisor (C=监工型)', () => {
      const result = calculateParentResult({ 11: 'C' });
      expect(result.scores.supervisor).toBe(1);
    });

    test('平局时负向类型优先: supervisor与coach平局应选supervisor', () => {
      // Using per-question mapping: Q4=A→supervisor, Q8=D→supervisor, Q7=D→coach, Q5=D→coach
      // supervisor=2, coach=2 → supervisor wins tie (negative > positive per PRD)
      const answers = { 4: 'A', 8: 'D', 7: 'D', 5: 'D' };
      const result = calculateParentResult(answers);
      expect(result.scores.supervisor).toBe(2);
      expect(result.scores.coach).toBe(2);
      expect(result.type).toBe('supervisor');
    });

    test('supervisor与emotional平局时supervisor优先', () => {
      // Q7=A(supervisor), Q11=B(emotional): supervisor=1, emotional=1 → supervisor wins
      // (plus other scores = 0)
      const answers = { 7: 'A', 11: 'B' };
      const result = calculateParentResult(answers);
      expect(result.scores.supervisor).toBe(1);
      expect(result.scores.emotional).toBe(1);
      expect(result.type).toBe('supervisor');
    });

    test('emotional与laissez_faire频次相同时emotional优先', () => {
      // Q7=B(emotional) Q6=D(laissez_faire) → emotional=1, laissez_faire=1 → emotional wins
      const answers = { 7: 'B', 6: 'D' };
      const result = calculateParentResult(answers);
      expect(result.scores.emotional).toBe(1);
      expect(result.scores.laissez_faire).toBe(1);
      expect(result.type).toBe('emotional');
    });

    test('Coach频次≥5时强制为coach类型', () => {
      // Q4=C(coach), Q5=C(laissez_faire), Q6=C(coach), Q7=C(laissez_faire), Q8=C(coach),
      // Q9=C(coach), Q10=C(coach), Q11=A(supervisor)
      // coach=5, laissez_faire=2, supervisor=1 → coach≥5 rule
      const answers = { 4: 'C', 5: 'C', 6: 'C', 7: 'C', 8: 'C', 9: 'C', 10: 'C', 11: 'A' };
      const result = calculateParentResult(answers);
      expect(result.scores.coach).toBe(5);
      expect(result.type).toBe('coach');
    });

    test('空答案应返回supervisor (默认)', () => {
      const result = calculateParentResult({});
      expect(result.type).toBe('supervisor');
      expect(result.scores.supervisor).toBe(0);
    });
  });
});

describe('授权码生成测试', () => {
  test('生成E版授权码', () => {
    const code = generateAuthCode('E');
    expect(code).toMatch(/^E[A-Za-z0-9]{12}$/);
  });

  test('生成T版授权码', () => {
    const code = generateAuthCode('T');
    expect(code).toMatch(/^T[A-Za-z0-9]{12}$/);
  });

  test('生成P版授权码', () => {
    const code = generateAuthCode('P');
    expect(code).toMatch(/^P[A-Za-z0-9]{12}$/);
  });

  test('生成C版授权码', () => {
    const code = generateAuthCode('C');
    expect(code).toMatch(/^C[A-Za-z0-9]{12}$/);
  });

  test('默认长度13字符 (1+12) 符合PRD要求 8-16', () => {
    const code = generateAuthCode('E');
    expect(code.length).toBeGreaterThanOrEqual(8);
    expect(code.length).toBeLessThanOrEqual(16);
  });

  test('自定义长度7+1=8仍合法', () => {
    const code = generateAuthCode('E', 7);
    expect(code.length).toBe(8);
  });

  test('自定义长度15+1=16仍合法', () => {
    const code = generateAuthCode('E', 15);
    expect(code.length).toBe(16);
  });

  test('生成的授权码应唯一', () => {
    const codes = new Set();
    for (let i = 0; i < 100; i++) {
      codes.add(generateAuthCode('E'));
    }
    expect(codes.size).toBe(100);
  });
});

describe('generateReport测试', () => {
  test('生成儿童版报告', () => {
    const result = { type: 'task_driven', score: 20 };
    const report = generateReport('child', result);
    expect(report).toBeDefined();
    expect(report.typeName).toContain('任务驱动');
    expect(report.score).toBe(20);
  });

  test('生成青少年版报告', () => {
    const result = { type: 'interest_driven', score: 20 };
    const report = generateReport('teen', result);
    expect(report).toBeDefined();
    expect(report.typeName).toContain('兴趣驱动');
  });

  test('生成家长版报告', () => {
    const result = { type: 'supervisor', score: 5 };
    const report = generateReport('parent', result);
    expect(report).toBeDefined();
    expect(report.typeName).toContain('监工型');
  });

  test('无效版本返回null', () => {
    const result = { type: 'task_driven', score: 20 };
    const report = generateReport('invalid', result);
    expect(report).toBeNull();
  });
});

describe('formatResponse测试', () => {
  test('成功响应应包含data字段', () => {
    const response = formatResponse(0, 'success', { id: 1 });
    expect(response.code).toBe(0);
    expect(response.message).toBe('success');
    expect(response.data).toEqual({ id: 1 });
  });

  test('错误响应无data字段时不应包含data', () => {
    const response = formatResponse(400, '参数错误');
    expect(response.code).toBe(400);
    expect(response.message).toBe('参数错误');
    expect(response).not.toHaveProperty('data');
  });

  test('data为null时不应包含data字段', () => {
    const response = formatResponse(0, 'success', null);
    expect(response).not.toHaveProperty('data');
  });

  test('data为0时应包含data字段 (falsy但有值)', () => {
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
});

describe('密码哈希测试', () => {
  test('密码哈希应正确生成', async () => {
    const password = 'testPassword123';
    const hash = await hashPassword(password);
    expect(hash).toBeDefined();
    expect(hash).not.toBe(password);
    expect(hash.length).toBeGreaterThan(20);
  });

  test('应能验证正确的密码', async () => {
    const password = 'testPassword123';
    const hash = await hashPassword(password);
    const isValid = await verifyPassword(password, hash);
    expect(isValid).toBe(true);
  });

  test('应拒绝错误的密码', async () => {
    const password = 'testPassword123';
    const hash = await hashPassword(password);
    const isValid = await verifyPassword('wrongPassword', hash);
    expect(isValid).toBe(false);
  });
});

describe('helpers - 分支覆盖补充', () => {
  test('calculateChildResult: Q4选C得1分 (else if C branch)', () => {
    // Q4 special scoring: A=3, B=2, C=1 - cover C branch
    expect(calculateChildResult({ 4: 'C' }).score).toBe(1);
  });

  test('calculateChildResult: Q5选A得1分 (if A branch for Q5)', () => {
    expect(calculateChildResult({ 5: 'A' }).score).toBe(1);
  });

  test('calculateChildResult: Q5选C得2分 (else if C branch for Q5)', () => {
    expect(calculateChildResult({ 5: 'C' }).score).toBe(2);
  });

  test('calculateTeenResult: score=0 应为task_driven (if score<=16 branch)', () => {
    const result = calculateTeenResult({});
    expect(result.score).toBe(0);
    expect(result.type).toBe('task_driven');
  });

  test('calculateParentResult:Coach频次为5时强制为coach类型 (coach>=5 boundary)', () => {
    // Q4=C(coach=1), Q6=C(coach=2), Q8=C(coach=3), Q9=C(coach=4), Q10=C(coach=5) → coach≥5
    const answers = { 4: 'C', 6: 'C', 8: 'C', 9: 'C', 10: 'C', 5: 'A', 7: 'A', 11: 'A' };
    const result = calculateParentResult(answers);
    expect(result.scores.coach).toBe(5);
    expect(result.type).toBe('coach');
  });

  test('calculateParentResult:laissez_faire与supervisor平局时supervisor优先', () => {
    // Q6=A(laissez_faire=1), Q4=A(supervisor=1) → supervisor wins tie
    // Q6=A→laissez_faire, Q4=A→supervisor
    const answers = { 4: 'A', 6: 'A' };
    const result = calculateParentResult(answers);
    expect(result.scores.supervisor).toBe(1);
    expect(result.scores.laissez_faire).toBe(1);
    expect(result.type).toBe('supervisor');
  });

  test('calculateParentResult:laissez_faire与supervisor平局时supervisor优先', () => {
    // Q4=A→supervisor, Q6=A→laissez_faire → supervisor=1, laissez_faire=1 → supervisor wins
    const answers = { 4: 'A', 6: 'A' };
    const result = calculateParentResult(answers);
    expect(result.scores.supervisor).toBe(1);
    expect(result.scores.laissez_faire).toBe(1);
    expect(result.type).toBe('supervisor');
  });
});

describe('分支覆盖: 无效答案隐含else分支 + JWT config fallback', () => {
  test('child: Q4无效答案(X)走implicit else分支不加分', () => {
    const result = calculateChildResult({ 4: 'X' });
    expect(result.score).toBe(0);
  });

  test('child: Q5无效答案(X)走implicit else分支不加分', () => {
    const result = calculateChildResult({ 5: 'X' });
    expect(result.score).toBe(0);
  });

  test('child: 标准题无效答案(X)走implicit else分支不加分', () => {
    const result = calculateChildResult({ 1: 'X' });
    expect(result.score).toBe(0);
  });

  test('teen: 无效答案(X)走implicit else分支不加分', () => {
    const result = calculateTeenResult({ 1: 'X' });
    expect(result.score).toBe(0);
  });

  test('parent: 无效答案(X)走implicit else分支不加分, 全0默认supervisor', () => {
    const result = calculateParentResult({ 4: 'X' });
    expect(result.scores.supervisor).toBe(0);
    expect(result.scores.emotional).toBe(0);
    expect(result.scores.coach).toBe(0);
    expect(result.scores.laissez_faire).toBe(0);
    expect(result.type).toBe('supervisor');
  });

  test('generateTokens: 使用config中配置的过期时间', () => {
    const payload = { adminId: 1, username: 'admin' };
    const tokens = generateTokens(payload);
    const decoded = verifyToken(tokens.accessToken);
    expect(decoded.adminId).toBe(1);
  });

  test('generateTokens: config fallback时使用默认2h/7d', () => {
    jest.resetModules();
    jest.doMock('../config', () => ({
      jwt: { secret: 'test-secret-key-for-jwt-testing-minimum-32-chars' }
    }));
    const { generateTokens: generateTokensFallback } = require('../utils/jwt');
    const payload = { adminId: 2, username: 'fallback_test' };
    const tokens = generateTokensFallback(payload);
    expect(tokens.accessToken).toBeDefined();
    expect(tokens.refreshToken).toBeDefined();
    jest.dontMock('../config');
  });
});