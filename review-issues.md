# 全面审查问题清单

> 审查日期: 2026-04-19
> 审查范围: backend + frontend-h5 + admin-dashboard
> 依据: PRD v2.11 + API Spec + 测试策略文档

---

## 一、Backend 问题

### P1 - 管理员登录锁定时间错误
- **文件**: `backend/src/controllers/adminController.js:34`
- **问题**: 锁定时长为 30 分钟，PRD §9.3 要求 15 分钟
- **代码**:
  ```javascript
  updateData.lockedUntil = new Date(Date.now() + 30 * 60 * 1000) // 应为 15
  ```
- **修复**: 改为 `15 * 60 * 1000`

---

## 二、Frontend-H5 问题

### ~~P0 - API Endpoint 错误~~（已验证为误报）
- **文件**: `frontend-h5/src/stores/index.js:65-77`
- **验证结果**: 前端调用 `/assessments` 正确，后端 routes/assessment.js:17 也是 `/assessments`
- **实际错误**: `backend/src/AGENTS.md` 文档写错为 `/submit`，需修正文档
- **状态**: ✅ 代码正确，无需修复

### ~~P1 - 授权码正则不一致~~（已验证为误报）
- **文件**: `frontend-h5/src/views/AuthCode.vue:64`
- **验证结果**: 前后端 regex 一致 (`/^[ETPC][a-zA-Z0-9]{7,15}$/`)，且后端 `generateAuthCode` 也生成小写字母
- **状态**: ✅ 无需修复

### P1 - Combo Guidance Card 逻辑
- **文件**: `frontend-h5/src/views/Report.vue:705-712`
- **问题**: `showComboGuidance` 逻辑可能需要验证
- **修复**: 验证 PRD 意图并修正

### P2 - 图片预加载竞态条件
- **文件**: `frontend-h5/src/views/Assessment.vue:147-155`
- **问题**: `immediate: true` 可能在题目加载前执行
- **修复**: 添加守卫检查

### P2 - ReportTabs 硬编码主题色
- **文件**: `frontend-h5/src/components/base/ReportTabs.vue:89-107`
- **问题**: 主题色硬编码，不够灵活
- **修复**: 使用 CSS 变量或 props

---

## 三、Admin-Dashboard 问题

### P1 - Dashboard 缺少 Distribution 数据
- **文件**: `admin-dashboard/src/views/Dashboard.vue`
- **问题**: 未调用 `/dashboard/distribution` API，PRD §8.2 要求显示类型分布
- **修复**: 添加 API 调用和图表展示

### P1 - /admins 访问无反馈
- **文件**: `admin-dashboard/src/router/index.js:57-58`
- **问题**: 非超级管理员访问 /admins 时静默重定向到 /，无错误提示
- **修复**: 显示错误消息或重定向到 403 页面

---

## 四、BACKLOG 中的遗留问题（已处理，忽略）

BACKLOG.md 中的问题已在之前的迭代中处理完毕，本次审查不重复处理。

---

## 五、修复优先级

1. **P0** (1个): API Endpoint 错误 - 功能完全损坏
2. **P1** (5个): 功能不匹配、用户体验问题
3. **P2** (7个): 次要问题、优化项

---

## 六、测试验证计划

每修复一个问题后：
1. 运行相关单元测试
2. 运行相关 E2E 测试
3. 手动验证功能
4. 更新此清单状态

最终完成后运行全量 E2E 测试。
