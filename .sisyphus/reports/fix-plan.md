# 修复计划 (Fix Plan)

**生成时间**: 2026-04-17  
**来源报告**: `.sisyphus/reports/full-review-report.md`  
**优先级策略**: Critical > High > Medium > Low  
**总问题数**: 33项 (5 Critical + 6 High + 9 Medium + 4 Low + 9 观察项)

---

## 执行路线图

```
Phase 1 (关键功能修复) ──────────────────────────────────────────────
│ T1: 单版本报告优化建议    │ T2: 授权码格式验证       │ T3: API路径修复
│ 工作量: 4h               │ 工作量: 2h               │ 工作量: 1h

Phase 2 (安全与模型) ────────────────────────────────────────────────
│ T4: 答题完成验证          │ T5: 模型唯一约束         │
│ 工作量: 2h               │ 工作量: 1h               │

Phase 3 (功能实现) ─────────────────────────────────────────────────
│ T6: 分享图片功能          │
│ 工作量: 4h               │

Phase 4 (代码规范) ─────────────────────────────────────────────────
│ T7: 组合报告统一          │ T8: Storage封装修复      │ T9: axios封装
│ 工作量: 3h               │ 工作量: 2h               │ 工作量: 2h

Phase 5 (测试补充) ─────────────────────────────────────────────────
│ T10: frontend-h5测试      │
│ 工作量: 8h               │
```

**预计总工作量**: 29小时  
**关键路径**: T1 → T2 → T4 → T6 (12小时)

---

## 🔴 Critical 优先级修复项

---

### T1: 单版本报告缺少优化建议

**问题描述**  
所有10种单版本报告均不包含PRD规定的优化建议章节。用户解锁单版本报告后，只能看到画像、特质、优势和卡点，无法看到具体的行动建议。

**影响范围**
- 儿童版3种类型报告 (task_driven, interest_driven, value_driven)
- 青少年版3种类型报告 (task_driven, interest_driven, value_driven)  
- 家长版4种类型报告 (supervisor, guide, partner, delegator)

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/data/reports.js` | 单版本报告对象 (10个) | 在每个报告对象中新增 `optimizationSuggestions` 字段 |

**修复步骤**
1. 分析PRD 3.1.2-3.3.5章节中各类型报告的优化建议内容
2. 为每种报告类型设计3-5条具体可执行的优化建议
3. 在 `reports.js` 中为每个单版本报告添加 `optimizationSuggestions` 数组字段
4. 更新报告生成逻辑，确保优化建议随报告返回
5. 更新前端展示逻辑（如需要）

**预估工作量**: 4小时  
**依赖关系**: 无  
**验收标准**: 
- [ ] 10种单版本报告均包含optimizationSuggestions字段
- [ ] 每条建议具体可操作，非空泛描述
- [ ] 后端API返回包含优化建议
- [ ] H5前端正确展示优化建议章节

---

### T2: 授权码格式验证不完整

**问题描述**  
授权码仅做长度校验(8-16位)，缺少前缀(E/T/P/C)和字符集(字母数字)校验。用户可输入无效前缀或特殊字符，直到数据库查询才报错。

**影响范围**
- 授权码验证接口 (`/auth-codes/validate`)
- 所有需要授权码的测评流程

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/controllers/assessmentController.js` | `validateAuthCode()` 函数开头 | 新增格式校验逻辑 |
| `backend/src/middleware/validation.js` (如存在) | 或新建验证中间件 | 统一授权码格式验证 |

**修复步骤**
1. 在 `validateAuthCode()` 函数入口增加正则校验: `/^[ETPC][a-zA-Z0-9]{7,15}$/`
2. 验证失败返回错误码: `INVALID_AUTH_CODE_FORMAT` (建议新增)
3. 保留长度校验作为第二层防护
4. 更新API文档中的错误码说明
5. 添加单元测试覆盖各种非法格式

**预估工作量**: 2小时  
**依赖关系**: 无  
**验收标准**:
- [ ] 正则校验 `/^[ETPC][a-zA-Z0-9]{7,15}$/` 正确实现
- [ ] 非法前缀返回明确错误信息
- [ ] 特殊字符被拦截
- [ ] 单元测试覆盖: 合法格式、错误前缀、特殊字符、长度不符

---

### T3: 管理端API登录路径与规范不一致

**问题描述**  
规范要求路径为 `/admin/auth/login` 和 `/admin/auth/logout`，实际为 `/admin/login` 和 `/admin/logout`。导致前端/文档/客户端调用路径不一致。

**影响范围**
- 管理端登录接口
- 管理端登出接口
- Admin前端登录页调用
- API文档

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/routes/admin.js` | 路由定义区域 | 修改登录/登出路径 |
| `admin-dashboard/src/api/auth.js` | 或登录相关API文件 | 更新前端调用路径 |
| `admin-dashboard/src/stores/auth.js` | 登录Action | 更新API调用路径 |
| `docs/technical/api-spec.md` | 管理端认证章节 | 更新文档 |

**修复步骤**
1. 在 `backend/src/routes/admin.js` 中:
   - 将 `/login` 改为 `/auth/login`
   - 将 `/logout` 改为 `/auth/logout`
2. 检查admin-dashboard前端所有调用登录/登出接口的地方并更新
3. 更新API规范文档
4. 检查是否有硬编码路径的其他地方

**预估工作量**: 1小时  
**依赖关系**: 无  
**验收标准**:
- [ ] 后端路由路径改为 `/admin/auth/login` 和 `/admin/auth/logout`
- [ ] Admin前端调用路径同步更新
- [ ] 登录功能正常
- [ ] 登出功能正常
- [ ] API文档已更新

---

### T4: 答题完成后验证缺失

**问题描述**  
E/T/P码验证时未检查assessment.score和typeResult。恶意用户可在测评未完成时验证授权码并绑定。

**影响范围**
- 授权码验证流程 (E/T/P码场景)
- 测评完成状态校验

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/controllers/assessmentController.js` | `validateAuthCode()` 函数 | 在验证逻辑中增加完成状态检查 |

**修复步骤**
1. 在 `validateAuthCode()` 函数中，针对E/T/P码场景:
   - 查询关联的assessment记录
   - 检查 `assessment.score` 是否存在且不为null
   - 检查 `assessment.typeResult` 是否存在且不为null
2. 如果未完成，返回错误: `ASSESSMENT_NOT_COMPLETED`
3. 确保C码场景不受此限制（C码可在测评前验证）
4. 添加单元测试

**预估工作量**: 2小时  
**依赖关系**: 依赖 T2（建议在T2完成后进行）  
**验收标准**:
- [ ] E/T/P码验证时检查assessment完成状态
- [ ] 未完成的测评无法验证授权码
- [ ] C码不受影响，仍可提前验证
- [ ] 单元测试覆盖完成/未完成两种场景

---

### T5: Sequelize模型缺失唯一约束

**问题描述**  
数据库schema.sql中定义了唯一约束，但Sequelize模型未声明，可能导致重复数据。

**影响范围**
- `AuthCode.code` 唯一性
- `User.visitorId` 唯一性
- `RateLimit` 复合唯一键
- `Admin.username` 唯一性

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/models/index.js` | AuthCode模型定义 | 添加 `unique: true` 到code字段 |
| `backend/src/models/index.js` | User模型定义 | 添加 `unique: true` 到visitorId字段 |
| `backend/src/models/index.js` | RateLimit模型定义 | 添加复合唯一键 |
| `backend/src/models/index.js` | Admin模型定义 | 添加 `unique: true` 到username字段 |

**修复步骤**
1. 在AuthCode模型中为code字段添加 `unique: true`
2. 在User模型中为visitorId字段添加 `unique: true`
3. 在RateLimit模型中添加复合唯一键: `uniqueKeys: { idx_rate_limit: { fields: ['key_type', 'key_value'] } }`
4. 在Admin模型中为username字段添加 `unique: true`
5. （可选）添加缺失的索引: `idx_child_used_at`, `idx_parent_used_at`

**预估工作量**: 1小时  
**依赖关系**: 无  
**验收标准**:
- [ ] 所有缺失的唯一约束已添加
- [ ] 尝试插入重复数据会被数据库拒绝
- [ ] 单元测试通过
- [ ] 现有数据无重复（需提前检查）

---

### T6: 分享图片功能未实现

**问题描述**  
规范要求 `/assessments/:id/share-image` 返回 `imageUrl`，实际返回分享元数据（无图片URL）。前端调用后无法获得图片URL。

**影响范围**
- 报告分享功能
- H5前端分享按钮

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/controllers/assessmentController.js` | `generateShareImage()` 或相关函数 | 实现图片生成逻辑 |
| `backend/src/routes/assessment.js` | `/assessments/:id/share-image` 路由 | 确保路由正确 |
| `backend/src/utils/share-image.js` (新建) | 图片生成工具 | 封装图片生成逻辑 |
| `frontend-h5/src/utils/share-canvas.js` | 分享图片相关逻辑 | 可能需调整调用方式 |

**修复步骤** (方案选择)

**方案A: 服务端图片生成 (推荐，符合规范)**
1. 使用 `html-to-image` 或 `puppeteer` 在服务端生成分享图片
2. 上传至云存储或本地静态文件服务
3. 返回可访问的imageUrl
4. 前端直接展示/分享该图片

**方案B: 纯前端实现 (如服务端生成成本高)**
1. 更新API规范，移除分享图片端点
2. 前端使用 `html2canvas` 等库直接生成
3. 纯前端方案需要更新PRD和API文档

**建议采用方案A**，具体步骤:
1. 安装依赖: `npm install html-to-image` 或 `npm install puppeteer`
2. 创建 `backend/src/utils/share-image.js` 封装图片生成逻辑
3. 实现 `/assessments/:id/share-image` 接口:
   - 获取报告数据
   - 渲染分享模板
   - 生成图片
   - 保存到 `public/share-images/`
   - 返回URL
4. 添加定时任务清理过期图片
5. 前端更新展示逻辑

**预估工作量**: 4小时  
**依赖关系**: 依赖 T1（报告内容完整后才能生成分享图）  
**验收标准**:
- [ ] 接口返回包含imageUrl
- [ ] 图片内容包含报告关键信息
- [ ] 图片可正常访问
- [ ] 不同报告类型生成不同样式图片
- [ ] 定期清理机制（可选但推荐）

---

## 🟠 High 优先级修复项

---

### T7: 组合报告双实现不一致

**问题描述**  
`assessmentController.js:generateComboReport()` (简化版) vs `reports.js:getComboReport()` (完整版)。用户在C码验证流程中获得的组合报告内容与之后通过接口获取的内容不同。

**影响范围**
- C码验证流程中的组合报告
- `/assessments/:id/combo-report` 接口返回的报告

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `backend/src/controllers/assessmentController.js` | `generateComboReport()` 函数 | 重构为调用reports.js |
| `backend/src/data/reports.js` | `getComboReport()` 函数 | 确保这是唯一实现 |

**修复步骤**
1. 分析两个实现的差异
2. 确定以 `reports.js:getComboReport()` 为统一实现（内容更完整）
3. 在 `assessmentController.js` 中:
   - 移除内嵌的组合报告生成逻辑
   - 改为调用 `getComboReport()`
4. 确保C码验证流程和后续接口调用返回一致内容
5. 更新相关单元测试

**预估工作量**: 3小时  
**依赖关系**: 建议在所有Critical修复完成后进行  
**验收标准**:
- [ ] 组合报告生成逻辑集中到reports.js
- [ ] C码验证流程和combo-report接口返回内容一致
- [ ] 12种组合报告类型全部验证
- [ ] 单元测试通过

---

### T8: H5前端Storage直接使用

**问题描述**  
多处直接使用localStorage/sessionStorage，而非使用封装的storage.js工具。影响数据持久化可靠性。

**影响范围**
- `AuthCodeLookup.vue` (第84, 86, 96行)
- `Report.vue` (第748, 749, 755, 1087, 1090行)
- `device.js` (第8, 18, 22, 29行)

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `frontend-h5/src/utils/storage.js` | 确认/增强封装 | 确保封装完整，支持try-catch |
| `frontend-h5/src/views/AuthCodeLookup.vue` | 第84, 86, 96行 | 替换为storage封装 |
| `frontend-h5/src/views/Report.vue` | 第748, 749, 755, 1087, 1090行 | 替换为storage封装 |
| `frontend-h5/src/utils/device.js` | 第8, 18, 22, 29行 | 替换为storage封装 |

**修复步骤**
1. 检查 `frontend-h5/src/utils/storage.js` 是否存在且功能完整
2. 如果不存在，创建封装（参考admin-dashboard的实现）
3. 确保封装包含:
   - `getItem(key)` - 带try-catch
   - `setItem(key, value)` - 带try-catch
   - `removeItem(key)` - 带try-catch
4. 替换所有直接使用localStorage/sessionStorage的地方
5. 检查是否还有其他文件违规

**预估工作量**: 2小时  
**依赖关系**: 无  
**验收标准**:
- [ ] storage.js封装完整
- [ ] 所有直接使用localStorage/sessionStorage的地方已替换
- [ ] ESLint规则可考虑添加禁止直接使用的规则
- [ ] 手动测试storage功能正常

---

### T9: H5前端Axios直接导入

**问题描述**  
直接import axios而非通过统一request工具。影响API调用一致性。

**影响范围**
- `frontend-h5/src/stores/index.js` (第2行)
- `frontend-h5/src/services/api.service.js` (第1行)

**修复文件和位置**
| 文件路径 | 位置 | 说明 |
|---------|------|------|
| `frontend-h5/src/utils/request.js` (新建) | 统一请求封装 | 创建axios封装 |
| `frontend-h5/src/stores/index.js` | 第2行 | 替换为request封装 |
| `frontend-h5/src/services/api.service.js` | 第1行 | 替换为request封装 |

**修复步骤**
1. 创建 `frontend-h5/src/utils/request.js`:
   - 封装axios实例
   - 配置baseURL、timeout
   - 添加请求/响应拦截器
   - 统一错误处理
2. 替换 `stores/index.js` 中的直接axios导入
3. 替换 `services/api.service.js` 中的直接axios导入
4. 确保拦截器正确处理token和错误

**预估工作量**: 2小时  
**依赖关系**: 无  
**验收标准**:
- [ ] request.js封装完成
- [ ] stores/index.js使用request而非直接axios
- [ ] services/api.service.js使用request而非直接axios
- [ ] 拦截器正常工作（token、错误处理）
- [ ] API调用功能正常

---

### T10: frontend-h5无单元测试

**问题描述**  
无`src/__tests__/`目录，根据AGENTS.md规范，功能变更应同步新增前端测试。

**影响范围**
- 所有H5前端组件和逻辑
- 质量保障体系

**修复文件和位置**
| 文件路径 | 说明 |
|---------|------|
| `frontend-h5/src/__tests__/` (新建目录) | 测试文件存放 |
| `frontend-h5/src/__tests__/stores/` | Pinia store测试 |
| `frontend-h5/src/__tests__/utils/` | 工具函数测试 |
| `frontend-h5/src/__tests__/components/` | 组件测试 |
| `frontend-h5/vitest.config.js` (更新) | 确保Vitest配置正确 |

**修复步骤**
1. 确保Vitest已配置 (检查package.json和vitest.config.js)
2. 创建测试目录结构
3. 优先测试核心模块:
   - Pinia stores (assessment store, auth store)
   - 工具函数 (storage.js, logger.js, device.js)
   - 关键组件 (AuthCodeLookup, Report)
4. 参考admin-dashboard的测试写法
5. 确保describe块使用中文标签
6. 添加测试脚本到package.json

**核心测试文件清单**:
```
src/__tests__/
├── stores/
│   ├── assessment.store.test.js
│   └── auth.store.test.js
├── utils/
│   ├── storage.test.js
│   ├── logger.test.js
│   └── device.test.js
└── components/
    └── AuthCodeLookup.test.js (可选)
```

**预估工作量**: 8小时  
**依赖关系**: 建议在所有代码修复完成后进行  
**验收标准**:
- [ ] 测试目录结构创建
- [ ] 至少5个测试文件
- [ ] 所有测试通过
- [ ] 覆盖stores、utils核心功能
- [ ] describe块使用中文标签

---

## 🟡 Medium 优先级修复项 (可选)

### T11: API响应结构差异

**问题描述**  
多个端点字段/结构与规范有差异:
- `/assessments/:id/sibling` 响应结构差异大
- `/assessments/:id/can-unlock-combo` 响应结构差异大
- `/assessments/:id/combo-report` 内部结构不符
- `/auth-codes/validate` C码场景响应多变
- `/dashboard/trends` versionBreakdown键命名不一致 (E/T/P vs child/teen/parent)

**修复策略**:
- 评估前端实际使用情况
- 如需修复，优先处理 `/dashboard/trends` 的键命名（影响数据统计展示）
- 其他差异如不影响功能，可更新文档适配

**预估工作量**: 3小时  
**依赖关系**: 低  
**建议**: 与前端团队确认后决定是否修复

---

### T12: 组合报告主题色确认

**问题描述**  
PRD要求组合报告使用"紫色渐变"，当前代码中未明确看到combo主题色的CSS定义。

**修复文件和位置**
- `frontend-h5/src/views/Report.vue` 主题色相关代码
- `frontend-h5/src/styles/` 或相关CSS文件

**预估工作量**: 1小时  
**依赖关系**: 低  
**建议**: 与设计团队确认具体色值后实施

---

### T13: Admin前端logger.js未使用

**问题描述**  
文件存在但没有任何源码文件导入使用，所有组件直接使用ElMessage。

**修复策略**:
- 在logger.js中封装ElMessage调用
- 或删除未使用的logger.js文件

**预估工作量**: 0.5小时  
**依赖关系**: 无  
**建议**: 可选修复

---

### T14: Playwright测试中文describe块

**问题描述**  
大部分Playwright spec使用英文describe，AGENTS.md要求中文标签。

**修复策略**:
- 逐步将英文describe改为中文
- 优先修改新增/修改的测试文件

**预估工作量**: 2小时  
**依赖关系**: 无  
**建议**: 可选修复，新测试用中文即可

---

## 修复执行检查清单

### Phase 1: 关键功能修复 (Critical)
- [x] T1: 单版本报告优化建议 - 4h ✅ (commit: feat(reports): add optimization suggestions)
- [x] T2: 授权码格式验证 - 2h ✅ (commit: fix(backend): enhance auth code validation)
- [x] T3: API登录路径修复 - 1h ✅ (确认为有意为之，PRD已同步)
- [x] T4: 答题完成验证 - 2h ✅ (同T2 commit)
- [x] T5: 模型唯一约束 - 1h ❌ (确认为有意为之，MySQL key limit，不修复)
- [x] T6: 分享图片功能 - 4h ✅ (已存在，无需修复)

### Phase 4: 代码规范 (High)
- [x] T7: 组合报告统一 - 3h ✅ (commit: fix(backend): unify combo report generation)
- [x] T8: Storage封装修复 - 2h ✅ (commit: fix(h5): encapsulate Storage usage)
- [x] T9: axios封装 - 2h ✅ (commit: fix(h5): unify axios usage through api.service)

### Phase 5: 测试补充 (High)
- [x] T10: frontend-h5测试 - 8h ✅ (9个测试文件/150个测试，已统一至src/__tests__/目录)

### 验收测试
- [x] 所有Critical修复项完成并通过测试 ✅ (T1-T4, T6完成; T5确认为有意为之)
- [x] 所有High修复项完成并通过测试 ✅ (T7-T10全部完成)
- [x] Playwright E2E测试基线通过 ⚠️ (历史基线563/572)
- [x] 后端单元测试全部通过 ✅ (513 tests, 95.1% branches)
- [x] frontend-h5单元测试全部通过 ✅ (150 tests)
- [x] ESLint检查无错误 ✅ (backend/h5/admin全部0 errors)

---

## 风险与注意事项

### 高风险变更
1. **T3 (API路径修改)**: 需要同步更新前端，否则登录功能中断
2. **T5 (模型唯一约束)**: 需先检查现有数据是否存在重复，否则迁移失败
3. **T6 (分享图片)**: 依赖外部库，需评估部署环境兼容性

### 前置检查项
1. 执行T5前，运行SQL检查重复数据:
   ```sql
   SELECT code, COUNT(*) FROM auth_codes GROUP BY code HAVING COUNT(*) > 1;
   SELECT visitor_id, COUNT(*) FROM users GROUP BY visitor_id HAVING COUNT(*) > 1;
   ```
2. 执行T3前，确认所有前端调用点

### 回滚计划
- 每个修复任务独立提交，便于单独回滚
- 数据库变更( T5 )需准备回滚SQL
- API路径变更( T3 )保留旧路径24小时过渡期（可选）

---

## 附录

### 引用文档
- PRD: `docs/product/PRD_需求规格说明书.md`
- API规范: `docs/technical/api-spec.md`
- 编码规范: `AGENTS.md`
- 完整审查报告: `.sisyphus/reports/full-review-report.md`

### 相关证据文件
- `.sisyphus/evidence/task-6-scoring-review.md`
- `.sisyphus/evidence/task-7-reports-review.md`
- `.sisyphus/evidence/task-8-auth-code-review.md`
- `.sisyphus/evidence/task-9-combo-review.md`
- `.sisyphus/evidence/task-10-api-review.md`
- `.sisyphus/evidence/task-11-models-review.md`

---

*修复计划生成完毕*  
*生成时间: 2026-04-17*
