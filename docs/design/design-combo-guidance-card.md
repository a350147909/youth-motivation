# 组合报告引导卡片 UI 设计规范

**文档版本**: v1.1  
**更新日期**: 2026-04-15  
**适用范围**: Frontend H5 - Report.vue  

---

## 1. 概述

组合报告引导卡片（Combo Guidance Card）是 C 码（组合版授权码）用户仅完成单版本测评时，在报告页底部展示的引导组件。其目的是引导用户完成另一版本测评，以解锁亲子组合分析报告。

### 1.1 核心变更（v1.1）

**2026-04-15 更新**：当用户已完成家长版测评时，卡片同时展示**儿童版**和**青少年版**两个入口按钮（而非单一按钮），允许用户自主选择完成任一版本。

---

## 2. 组件结构

```
Combo Guidance Card
├── 图标区域 (guidance-icon)
│   └── 🔐 锁图标
├── 标题 (guidance-title)
│   └── "解锁亲子组合报告"
├── 说明文案 (guidance-desc)
│   └── "您的C码已解锁当前版本报告。完成以下任一版本测评后，即可查看亲子组合分析报告。"
├── 进度指示器 (guidance-progress)
│   ├── 已完成版本项 (progress-item.completed)
│   └── 待完成版本项 (progress-item.pending) × 1~2个
└── 操作按钮组 (guidance-actions)
    └── BaseButton × 1~2个
```

---

## 3. 视觉规范

### 3.1 容器样式

```css
.combo-guidance {
  margin: 32px 0;
  padding: 32px 24px;
  border-radius: 24px;
  text-align: center;
  animation: slideUp 0.5s ease;
  position: relative;
  overflow: hidden;
}
```

### 3.2 主题配色

卡片主题随**当前已完成版本**的报告主题联动：

| 当前已完成版本 | 主题类名 | 背景渐变 | 边框颜色 |
|------|------|------|------|
| 儿童版 | `.adventure` | `#FFF7ED → #FFEDD5` | `#FF6B35` (活力橙) |
| 青少年版 | `.challenge` | `#EFF6FF → #DBEAFE` | `#3B82F6` (电光蓝) |
| 家长版 | `.professional` | `#F0FDFA → #CCFBF1` | `#1E3A5F` (深海蓝) |

### 3.3 背景装饰

45度斜纹条纹，6%透明度：

```css
background: repeating-linear-gradient(
  45deg,
  transparent,
  transparent 10px,
  currentColor 10px,
  currentColor 20px
);
opacity: 0.06;
```

---

## 4. 内容规范

### 4.1 进度指示器

**已完成项样式** (`.completed`)：
- 背景: `rgba(16, 185, 129, 0.1)`
- 图标背景: `rgba(16, 185, 129, 0.15)`
- 状态文字颜色: `#10B981` (绿色)

**待完成项样式** (`.pending`)：
- 背景: `rgba(156, 163, 175, 0.1)`
- 图标背景: `rgba(156, 163, 175, 0.15)`
- 状态文字颜色: `#9CA3AF` (灰色)

**版本图标对照表**：

| 版本 | 图标 | 已完成显示 | 待完成显示 |
|------|------|------|------|
| 儿童版 | 🧭 | "已完成 ✓" | "待完成" |
| 青少年版 | 🏆 | "已完成 ✓" | "待完成" |
| 家长版 | 📊 | "已完成 ✓" | "待完成" |

### 4.2 操作按钮组（v1.1 重要更新）

**布局规则**：
- 默认垂直堆叠 (`flex-direction: column`)
- 宽屏模式（≥380px）水平排列 (`flex-direction: row`)
- 按钮间距: `12px`
- 水平模式下每个按钮 `flex: 1`

**按钮主题规则**：

| 已完成版本 | 按钮数量 | 按钮1 | 按钮2 |
|------|------|------|------|
| 儿童版 | 1 | "去做家长版测评" (professional) | - |
| 青少年版 | 1 | "去做家长版测评" (professional) | - |
| 家长版 | 2 | "去做儿童版测评" (adventure) | "去做青少年版测评" (challenge) |

**按钮渐变配色**：

```css
/* 儿童版按钮 */
.theme-adventure {
  background: linear-gradient(135deg, #FF8C42 0%, #FF6B35 100%);
  color: white;
}

/* 青少年版按钮 */
.theme-challenge {
  background: linear-gradient(135deg, #4A90D9 0%, #3B82F6 100%);
  color: white;
}

/* 家长版按钮 */
.theme-professional {
  background: linear-gradient(135deg, #2C3E50 0%, #1E3A5F 100%);
  color: white;
}
```

---

## 5. 显示逻辑

### 5.1 显示条件（需同时满足）

1. 当前为 C 码组合模式 (`route.query.combo === 'true'`)
2. 仅完成单版本测评 (`siblingResult` 为空)
3. 当前报告已授权 (`isAuthorized === true`)

### 5.2 数据模型

```typescript
interface MissingVersion {
  version: 'child' | 'teen' | 'parent';
  label: string;
  icon: string;
  description: string;
  theme: 'adventure' | 'challenge' | 'professional';
}

// 家长版完成后返回两个待完成版本
const missingVersions: MissingVersion[] = [
  {
    version: 'child',
    label: '儿童版',
    icon: '🧭',
    description: '让孩子完成儿童版测评',
    theme: 'adventure'
  },
  {
    version: 'teen',
    label: '青少年版',
    icon: '🏆',
    description: '让孩子完成青少年版测评',
    theme: 'challenge'
  }
];
```

---

## 6. 动画规范

**入场动画**：

```css
@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

animation: slideUp 0.5s ease;
```

---

## 7. 响应式适配

**断点规则**：

| 屏幕宽度 | 按钮布局 | 说明 |
|------|------|------|
| < 380px | 垂直堆叠 | 按钮占满宽度 |
| ≥ 380px | 水平排列 | 按钮均分宽度，gap: 12px |

---

## 8. 实现文件

| 文件路径 | 说明 |
|------|------|
| `frontend-h5/src/views/Report.vue` | 主组件实现 (lines 283-325) |
| `frontend-h5/src/components/base/BaseButton.vue` | 按钮基础组件 |

### 8.1 关键代码位置

- **模板区域**: `Report.vue` lines 283-325
- **计算属性 `missingVersions`**: `Report.vue` lines 620-658
- **样式区域 `.guidance-actions`**: `Report.vue` lines 1848-1875

---

## 9. 更新记录

| 日期 | 版本 | 变更内容 |
|------|------|------|
| 2026-04-15 | v1.1 | 家长版完成后同时展示儿童版和青少年版两个按钮；添加按钮水平排列响应式规则；更新图标（🧒→🧭） |
| 2026-04-15 | v1.0 | 初始版本，单按钮设计 |

---

## 10. 设计截图参考

### 10.1 家长版完成后的双按钮状态

```
┌─────────────────────────────────────┐
│              🔐                      │
│      解锁亲子组合报告                │
│                                     │
│  您的C码已解锁当前版本报告。         │
│  完成以下任一版本测评后，即可        │
│  查看亲子组合分析报告。              │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 📊 家长版           已完成 ✓ │ │
│  └───────────────────────────────┘ │
│  ┌───────────────────────────────┐ │
│  │ 🧭 儿童版           待完成   │ │
│  └───────────────────────────────┘ │
│  ┌───────────────────────────────┐ │
│  │ 🏆 青少年版         待完成   │ │
│  └───────────────────────────────┘ │
│                                     │
│  ┌──────────────┐ ┌──────────────┐ │
│  │ 🧭 去做儿童版 │ │ 🏆 去做青少年版│ │
│  │    测评       │ │    测评       │ │
│  └──────────────┘ └──────────────┘ │
└─────────────────────────────────────┘
```

### 10.2 儿童版/青少年版完成后的单按钮状态

```
┌─────────────────────────────────────┐
│              🔐                      │
│      解锁亲子组合报告                │
│                                     │
│  ...                                │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 🧭 儿童版           已完成 ✓ │ │
│  └───────────────────────────────┘ │
│  ┌───────────────────────────────┐ │
│  │ 📊 家长版           待完成   │ │
│  └───────────────────────────────┘ │
│                                     │
│  ┌───────────────────────────────┐ │
│  │ 📊 去做家长版测评              │ │
│  └───────────────────────────────┘ │
└─────────────────────────────────────┘
```
