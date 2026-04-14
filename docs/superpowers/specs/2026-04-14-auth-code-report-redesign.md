# 授权码查看报告流程优化设计

**日期**: 2026-04-14
**状态**: 待实现
**方案**: 方案A — 路由跳转复用 Report.vue

---

## 1. 背景与问题

当前通过授权码直接查看报告（`/auth-lookup` 路由）使用 `AuthCodeLookup.vue` 组件，与正常测评流程后的报告展示（`Report.vue`）存在显著差异：

| 维度 | AuthCodeLookup.vue | Report.vue |
|------|---|---|
| 分数环尺寸 | 120px | 160px + 动画 |
| 报告内容区 | 简单白卡片堆叠 | 独立圆角卡片 + 图标 + 阴影 + 动画 |
| 主题样式 | 基础3色差异小 | 丰富3主题（字体、背景、阴影联动） |
| 操作按钮 | 仅"返回首页" | "生成分享图" + "返回首页" |
| 组合报告 | 不支持 | 支持（卡片入口 + Modal弹窗） |
| 分享功能 | 不支持 | 支持 |

此外，C码（组合版授权码）的场景需要同时展示**儿童/青少年报告 + 家长报告 + 组合报告**，当前 AuthCodeLookup.vue 完全不支持。

## 2. 需求描述

### 2.1 单版本授权码（E/T/P码）

输入儿童版/青少年版/家长版单独的授权码后，直接展示对应报告。展示效果必须与正常测评流程后的报告内容**完全一致**。

### 2.2 组合版授权码（C码）

输入组合版授权码后，需要同时展示：
1. **儿童/青少年报告** — 完整单版本报告
2. **家长报告** — 完整单版本报告
3. **亲子组合报告** — 匹配分析 + 教育建议 + 行动指南

## 3. 技术方案

### 3.1 核心思路

AuthCodeLookup.vue 输入授权码后，通过 API 获取 assessmentId，直接 `router.push('/report/:id')` 跳转到 Report.vue 展示报告。零代码重复，报告展示100%一致。

### 3.2 前端改动

#### 3.2.1 AuthCodeLookup.vue（简化为纯输入页）

- 移除内联报告展示逻辑（删除 `.report-section` 模板块）
- 保留授权码输入表单
- API 调用成功后，获取 `assessmentId`，执行 `router.push('/report/' + id)`
- 对于C码，需要额外获取关联的 assessment 信息，通过 route query 传递

改动后的流程：
```
用户输入授权码
  → getAssessmentByAuthCode(code)
  → 获取 assessmentId + version + isCombo 等信息
  → router.push({ path: '/report/:id', query: { ... } })
```

#### 3.2.2 Report.vue（新增C码Tab切换支持）

当前 Report.vue 已支持单版本报告展示 + 组合报告 Modal。新增改动：

1. **新增Tab导航组件**（仅C码场景显示）：
   - 通过 route query 参数 `combo=true` 判断是否为C码查看场景
   - 显示3个Tab：`孩子/青少年报告` | `家长报告` | `亲子组合报告`
   - Tab切换时更换当前显示的 assessment 数据，同时联动主题色

2. **Tab切换逻辑**：
   - C码查看时，API 需返回关联的两个 assessmentId
   - 默认显示孩子/青少年报告（child/teen 版本）
   - 点击"家长报告"Tab → 切换为 parent 版本报告数据
   - 点击"亲子组合报告"Tab → 展示组合报告内容（从Modal改为内嵌展示）

3. **主题色联动**：
   - child 版本 → adventure 主题（活力橙 #FF6B35）
   - teen 版本 → challenge 主题（电光蓝 #3B82F6）
   - parent 版本 → professional 主题（深海蓝 #1E3A5F）
   - combo 主题 → 紫色渐变（#667eea → #764ba2）或混合双色

### 3.3 后端改动

#### 3.3.1 getAssessmentByAuthCode 接口扩展

当前 `GET /assessments/by-auth-code/:code` 仅返回单个 assessment。C码场景需要额外返回关联信息：

```javascript
// 现有返回
{
  id, version, score, typeResult, typeName, portrait,
  reportContent, isAuthorized, isReclaimed
}

// C码新增字段
{
  ...existing,
  isComboCode: true,          // 是否为组合码
  siblingAssessmentId: 123,   // 关联的另一个assessment的ID
  siblingVersion: 'parent',   // 关联assessment的版本
  canViewCombo: true,         // 是否可查看组合报告
  comboReportId: 456          // 组合报告ID（如果有）
}
```

#### 3.3.2 Report.vue 的 fetchReport 扩展

Report.vue 在收到 combo query 参数后，额外调用：
- `getAssessment(siblingAssessmentId)` 获取另一版本报告
- `getComboReport(assessmentId)` 获取组合报告数据

### 3.4 UI设计细节

#### Tab导航组件样式

```
┌─────────────────────────────────────┐
│  [🧭 孩子报告] [📊 家长报告] [👨‍👩‍👧 亲子报告] │
└─────────────────────────────────────┘
```

- **默认态**：半透明白底 + 灰色文字
- **激活态**：对应主题色渐变背景 + 白色文字
- **切换动画**：内容区 slideUp 动画
- **位置**：页面顶部，report-header 下方

#### 组合报告Tab页内容（内嵌展示，非Modal）

复用现有 `BaseModal` 中的展示结构，但改为直接内嵌在 Tab 内容区：

```
┌─────────────────────────────────────┐
│  🧭 任务驱动型探险家  ×  📊 教练支持型  │ ← 类型配对卡片（左右排列）
├─────────────────────────────────────┤
│  💡 匹配分析                        │
│  匹配等级：⭐⭐⭐⭐ 高度匹配          │
│  您的孩子属于任务驱动型...            │
├─────────────────────────────────────┤
│  📚 给孩子的建议                     │
│  1. 了解自己的动力来源...             │
│  2. 建立良好的学习习惯...             │
├─────────────────────────────────────┤
│  🎯 给家长的建议                     │
│  ✓ 每天留出15分钟...                 │
│  ✓ 关注孩子的情绪变化...              │
└─────────────────────────────────────┘
```

#### 分数环展示

单版本报告Tab切换时，分数环随之更新：
- 切换到child/teen Tab → 显示对应版本的分数环 + 类型
- 切换到parent Tab → 显示家长版分数环 + 类型
- 切换到combo Tab → 显示双分数环（左右排列，child分数 + parent分数）

## 4. 改动文件清单

| 文件 | 改动内容 |
|------|---------|
| `frontend-h5/src/views/AuthCodeLookup.vue` | 简化为纯输入页，移除报告展示，改用路由跳转 |
| `frontend-h5/src/views/Report.vue` | 新增C码Tab导航 + 主题联动 + 组合报告内嵌展示 |
| `frontend-h5/src/components/base/ReportTabs.vue` | 新建Tab导航组件 |
| `frontend-h5/src/router/index.js` | Report路由支持combo query参数 |
| `backend/src/controllers/assessmentController.js` | getAssessmentByAuthCode 返回C码关联信息 |
| `docs/PRD_需求规格说明书.md` | 更新授权码查看报告相关章节 |

## 5. 验收标准

1. **单版本码（E/T/P）**：输入授权码后跳转到 Report.vue，报告展示与正常测评流程100%一致
2. **组合码（C码）**：输入C码后跳转 Report.vue，顶部显示3个Tab，可切换查看孩子/家长/亲子组合报告
3. **主题联动**：Tab切换时，页面背景、分数环、文字颜色等主题元素同步变化
4. **分享功能**：授权码查看的报告页同样支持"生成分享图"
5. **向后兼容**：直接通过 `/report/:id` 访问时（正常测评流程），不显示Tab导航

## 6. 风险与注意事项

- C码可能只完成了单版本（另一个版本未测评），此时应只展示已完成的版本报告，组合报告Tab置灰不可点击
- 授权码查看的报告页不应显示"解锁完整报告"的blur遮罩（已授权状态）
- 路由跳转后应保持返回按钮能回到 `/auth-lookup` 或首页，而非上一步测评页
