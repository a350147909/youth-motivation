const { getReport, getComboReport, reports, comboReports } = require('../data/reports');

describe('Report Generation', () => {
  describe('getReport - Single Version Reports', () => {
    test('should return child task_driven report', () => {
      const report = getReport('child', 'task_driven', 20);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('任务驱动');
      expect(report.score).toBe(20);
    });

    test('should return child interest_driven report', () => {
      const report = getReport('child', 'interest_driven', 30);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('兴趣驱动');
    });

    test('should return child value_driven report', () => {
      const report = getReport('child', 'value_driven', 40);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('价值驱动');
    });

    test('should return teen task_driven report', () => {
      const report = getReport('teen', 'task_driven', 15);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('任务驱动');
    });

    test('should return teen interest_driven report', () => {
      const report = getReport('teen', 'interest_driven', 20);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('兴趣驱动');
    });

    test('should return teen value_driven report', () => {
      const report = getReport('teen', 'value_driven', 25);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('价值驱动');
    });

    test('should return parent supervisor report', () => {
      const report = getReport('parent', 'supervisor', 0);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('监工型');
    });

    test('should return parent emotional report', () => {
      const report = getReport('parent', 'emotional', 0);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('悲情型');
    });

    test('should return parent laissez_faire report', () => {
      const report = getReport('parent', 'laissez_faire', 0);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('放任无力');
    });

    test('should return parent coach report', () => {
      const report = getReport('parent', 'coach', 0);
      expect(report).toBeDefined();
      expect(report.typeName).toContain('教练支持');
    });

    test('should return null for invalid version', () => {
      const report = getReport('invalid', 'task_driven', 20);
      expect(report).toBeNull();
    });

    test('should return null for invalid type', () => {
      const report = getReport('child', 'invalid', 20);
      expect(report).toBeNull();
    });
  });

  describe('getReport - Field Completeness', () => {
    const expectedChildFields = ['typeName', 'portrait', 'traits', 'advantages', 'weaknesses'];
    const expectedTeenFields = ['typeName', 'portrait', 'traits', 'advantages', 'weaknesses'];
    const expectedParentFields = ['typeName', 'portrait', 'traits', 'advantages', 'weaknesses'];

    test('child reports should have all required fields', () => {
      ['task_driven', 'interest_driven', 'value_driven'].forEach(type => {
        const report = reports.child[type];
        expectedChildFields.forEach(field => {
          expect(report).toHaveProperty(field);
          if (field === 'advantages' || field === 'weaknesses') {
            expect(Array.isArray(report[field])).toBe(true);
            expect(report[field].length).toBeGreaterThan(0);
          } else {
            expect(typeof report[field]).toBe('string');
            expect(report[field].length).toBeGreaterThan(0);
          }
        });
      });
    });

    test('teen reports should have all required fields', () => {
      ['task_driven', 'interest_driven', 'value_driven'].forEach(type => {
        const report = reports.teen[type];
        expectedTeenFields.forEach(field => {
          expect(report).toHaveProperty(field);
          if (field === 'advantages' || field === 'weaknesses') {
            expect(Array.isArray(report[field])).toBe(true);
            expect(report[field].length).toBeGreaterThan(0);
          } else {
            expect(typeof report[field]).toBe('string');
            expect(report[field].length).toBeGreaterThan(0);
          }
        });
      });
    });

    test('parent reports should have all required fields', () => {
      ['supervisor', 'emotional', 'laissez_faire', 'coach'].forEach(type => {
        const report = reports.parent[type];
        expectedParentFields.forEach(field => {
          expect(report).toHaveProperty(field);
          if (field === 'advantages') {
            expect(Array.isArray(report[field])).toBe(true);
            expect(report[field].length).toBeGreaterThan(0);
          } else if (field === 'weaknesses') {
            expect(Array.isArray(report[field])).toBe(true);
            // coach type has empty weaknesses by design (positive parent model)
          } else {
            expect(typeof report[field]).toBe('string');
            expect(report[field].length).toBeGreaterThan(0);
          }
        });
      });
    });

    test('coach parent should have empty weaknesses array', () => {
      expect(reports.parent.coach.weaknesses).toEqual([]);
    });

    test('getReport should include version field', () => {
      const childReport = getReport('child', 'task_driven', 20);
      expect(childReport.version).toBe('儿童版');
      const teenReport = getReport('teen', 'task_driven', 20);
      expect(teenReport.version).toBe('青少年版');
      const parentReport = getReport('parent', 'supervisor', 5);
      expect(parentReport.version).toBe('家长版');
    });
  });

  describe('getComboReport - Combo Reports', () => {
    test('should return supervisor + task_driven combo report', () => {
      const report = getComboReport('supervisor', 'task_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBeDefined();
      expect(report.conflicts).toBeInstanceOf(Array);
      expect(report.childAdvice).toBeDefined();
      expect(report.parentAdvice).toBeDefined();
    });

    test('should return supervisor + interest_driven combo report', () => {
      const report = getComboReport('supervisor', 'interest_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★');
    });

    test('should return supervisor + value_driven combo report', () => {
      const report = getComboReport('supervisor', 'value_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★');
    });

    test('should return emotional + task_driven combo report', () => {
      const report = getComboReport('emotional', 'task_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★');
    });

    test('should return emotional + interest_driven combo report', () => {
      const report = getComboReport('emotional', 'interest_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★');
    });

    test('should return emotional + value_driven combo report', () => {
      const report = getComboReport('emotional', 'value_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★★');
    });

    test('should return laissez_faire + task_driven combo report', () => {
      const report = getComboReport('laissez_faire', 'task_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★');
    });

    test('should return laissez_faire + interest_driven combo report', () => {
      const report = getComboReport('laissez_faire', 'interest_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★★');
    });

    test('should return laissez_faire + value_driven combo report', () => {
      const report = getComboReport('laissez_faire', 'value_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★★★');
    });

    test('should return coach + task_driven combo report', () => {
      const report = getComboReport('coach', 'task_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★★★★');
    });

    test('should return coach + interest_driven combo report', () => {
      const report = getComboReport('coach', 'interest_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★★★★');
    });

    test('should return coach + value_driven combo report', () => {
      const report = getComboReport('coach', 'value_driven');
      expect(report).toBeDefined();
      expect(report.matchLevel).toBe('★★★★★');
    });

    test('should return null for invalid combination', () => {
      const report = getComboReport('invalid', 'invalid');
      expect(report).toBeNull();
    });

    test('should return null for invalid parent type', () => {
      const report = getComboReport('unknown', 'task_driven');
      expect(report).toBeNull();
    });

    test('should return null for invalid child type', () => {
      const report = getComboReport('supervisor', 'unknown');
      expect(report).toBeNull();
    });

  });

  describe('getComboReport - Field Completeness', () => {
    const expectedFields = ['matchLevel', 'matchDescription', 'conflicts', 'childAdvice', 'parentAdvice'];

    test('all 12 combo reports should have all required fields', () => {
      const parentTypes = ['supervisor', 'emotional', 'laissez_faire', 'coach'];
      const childTypes = ['task_driven', 'interest_driven', 'value_driven'];
      let comboCount = 0;

      parentTypes.forEach(parentType => {
        childTypes.forEach(childType => {
          comboCount++;
          const report = getComboReport(parentType, childType);
          expect(report).not.toBeNull();
          expectedFields.forEach(field => {
            expect(report).toHaveProperty(field);
          });
          expect(Array.isArray(report.conflicts)).toBe(true);
          expect(report.conflicts.length).toBeGreaterThan(0);
          expect(report.childAdvice).toHaveProperty('title');
          expect(report.childAdvice).toHaveProperty('tips');
          expect(Array.isArray(report.childAdvice.tips)).toBe(true);
          expect(report.parentAdvice).toHaveProperty('title');
          expect(report.parentAdvice).toHaveProperty('tips');
          expect(Array.isArray(report.parentAdvice.tips)).toBe(true);
        });
      });

      expect(comboCount).toBe(12);
    });
  });

  describe('Data Integrity', () => {
    test('reports data should have exactly 3 child types', () => {
      expect(Object.keys(reports.child)).toHaveLength(3);
      expect(Object.keys(reports.child)).toContain('task_driven');
      expect(Object.keys(reports.child)).toContain('interest_driven');
      expect(Object.keys(reports.child)).toContain('value_driven');
    });

    test('reports data should have exactly 3 teen types', () => {
      expect(Object.keys(reports.teen)).toHaveLength(3);
      expect(Object.keys(reports.teen)).toContain('task_driven');
      expect(Object.keys(reports.teen)).toContain('interest_driven');
      expect(Object.keys(reports.teen)).toContain('value_driven');
    });

    test('reports data should have exactly 4 parent types', () => {
      expect(Object.keys(reports.parent)).toHaveLength(4);
      expect(Object.keys(reports.parent)).toContain('supervisor');
      expect(Object.keys(reports.parent)).toContain('emotional');
      expect(Object.keys(reports.parent)).toContain('laissez_faire');
      expect(Object.keys(reports.parent)).toContain('coach');
    });

    test('combo reports should have exactly 4 parent types', () => {
      expect(Object.keys(comboReports)).toHaveLength(4);
      expect(Object.keys(comboReports)).toContain('supervisor');
      expect(Object.keys(comboReports)).toContain('emotional');
      expect(Object.keys(comboReports)).toContain('laissez_faire');
      expect(Object.keys(comboReports)).toContain('coach');
    });

    test('each combo parent type should have exactly 3 child types', () => {
      const parentTypes = Object.keys(comboReports);
      parentTypes.forEach(parentType => {
        expect(Object.keys(comboReports[parentType])).toHaveLength(3);
        expect(Object.keys(comboReports[parentType])).toContain('task_driven');
        expect(Object.keys(comboReports[parentType])).toContain('interest_driven');
        expect(Object.keys(comboReports[parentType])).toContain('value_driven');
      });
    });
  });

  describe('getReport - versionNames branch coverage', () => {
    test('known version uses versionNames lookup', () => {
      const childReport = getReport('child', 'task_driven', 20);
      expect(childReport.version).toBe('儿童版');
      expect(childReport.version).not.toBe('child');
    });

    test('teen version uses versionNames lookup', () => {
      const teenReport = getReport('teen', 'interest_driven', 20);
      expect(teenReport.version).toBe('青少年版');
      expect(teenReport.version).not.toBe('teen');
    });

    test('parent version uses versionNames lookup', () => {
      const parentReport = getReport('parent', 'supervisor', 5);
      expect(parentReport.version).toBe('家长版');
      expect(parentReport.version).not.toBe('parent');
    });
  });
});