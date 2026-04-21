# 系统架构设计文档

**文档版本**: v1.0  
**最后更新**: 2026-04-19  
**项目**: 少年学习动力觉醒测评系统

---

## 1. 概述

### 1.1 项目简介

少年学习动力觉醒测评系统是一款面向小学高年级、初中学生及其家长的在线测评 H5 应用。系统通过三套不同版本的测评问卷（儿童版、青少年版、家长版），帮助用户了解学习动力类型与家庭教育模式，并生成个性化分析报告及亲子组合报告。

### 1.2 设计目标

| 目标 | 说明 |
|------|------|
| **轻量化** | 以静态页面为主，优先保证加载速度与移动端适配 |
| **易部署** | 基于 Docker Compose 一键部署，降低运维门槛 |
| **可扩展** | 前后端分离，预留报告模板动态化与多渠道对接能力 |
| **安全性** | 匿名测评 + 设备指纹 + 授权码机制，兼顾用户体验与数据安全 |

### 1.3 核心设计原则

- **前后端完全分离**：3 个独立应用（H5 前端、管理后台、后端 API）无任何代码共享，通过 HTTP/REST 通信
- **无共享包设计**：不使用 monorepo 工具（pnpm workspace / Lerna 等），各应用独立维护依赖
- **无服务器状态**：后端为无状态服务，会话信息保存在客户端 Token 中，便于水平扩展

---

## 2. 技术栈

### 2.1 前端

| 应用 | 框架 | 构建工具 | UI 库 | 状态管理 | 测试框架 |
|------|------|----------|-------|----------|----------|
| H5 用户端 | Vue 3 | Vite 5 | 原生 + Sass | Pinia 3 | Vitest + Vue Test Utils |
| 管理后台 | Vue 3 | Vite 5 | Element Plus 2 | Pinia 3 | Vitest |

### 2.2 后端

| 层级 | 技术 | 版本 | 说明 |
|------|------|------|------|
| 运行时 | Node.js | >= 18 | Express.js 4 (CommonJS) |
| ORM | Sequelize 6 | MySQL 8.1 | 应用层管理关联，无数据库外键 |
| 认证 | JWT | jsonwebtoken 9 | Access Token (2h) + Refresh Token (7d) |
| 安全 | Helmet + CORS + express-rate-limit | — | 基础安全防护与接口限流 |
| 定时任务 | node-cron | — | 数据清理等后台任务 |
| 测试 | Jest + Supertest | — | 覆盖率阈值 90% |

### 2.3 基础设施

| 组件 | 技术 | 用途 |
|------|------|------|
| 反向代理 | Nginx (Alpine) | 路由分发、SSL 终止、静态资源缓存 |
| 容器化 | Docker + Docker Compose | 开发/生产环境一致部署 |
| 数据库 | MySQL 8.1 | 持久化存储 |

---

## 3. 总体架构

### 3.1 部署架构图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           客户端 (移动端浏览器)                           │
│                    ┌─────────────┐    ┌─────────────┐                   │
│                    │   H5 前端    │    │  管理后台    │                   │
│                    │  :80 (Nginx)│    │:80/admin    │                   │
│                    └──────┬──────┘    └──────┬──────┘                   │
│                           │                  │                          │
└───────────────────────────┼──────────────────┼──────────────────────────┘
                            │                  │
                            ▼                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                           Nginx (反向代理层)                              │
│  ┌─────────────────────────────────────────────────────────────────┐   │
│  │  /              → frontend-h5/dist (静态文件)                    │   │
│  │  /admin/        → admin-dashboard/dist (静态文件)                │   │
│  │  /api/          → backend:3000 (API 代理)                        │   │
│  └─────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                         Backend API (Node.js/Express)                   │
│                              Port :3000                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│  │   Routes    │  │ Controllers │  │   Models    │  │  Services   │    │
│  │  (Express)  │  │  (Thin Hdlr)│  │  (Sequelize)│  │  (Biz Logic)│    │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘    │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                            MySQL 8.1                                    │
│         youth_motivation (users / assessments / auth_codes ...)         │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.2 请求流转

1. **用户端请求**：浏览器 → Nginx (`/`) → H5 静态资源 → Vue Router 处理前端路由
2. **API 请求**：浏览器/Nginx (`/api/`) → Express 后端 → Sequelize ORM → MySQL
3. **管理后台请求**：浏览器 → Nginx (`/admin/`) → 管理后台静态资源 → 调用 `/api/v1/admin/*`

---

## 4. 应用架构

### 4.1 应用关系

系统由 3 个**完全独立**的应用组成，无共享代码、无 workspace 工具：

```
youth-motivation/
├── frontend-h5/        # 用户端 H5（Vue 3 + Vite）
├── admin-dashboard/    # 管理后台（Vue 3 + Element Plus）
└── backend/            # REST API（Express + Sequelize）
```

- 每个应用拥有独立的 `package.json`、`node_modules` 和 Dockerfile
- 通信方式：**纯 HTTP REST API**
- 构建产物：H5 与管理后台均为静态文件，由 Nginx 直接提供服务

### 4.2 端口与职责

| 应用 | 开发端口 | 生产暴露 | 职责 |
|------|----------|----------|------|
| frontend-h5 | 3001 | 80 (Nginx) | 用户测评、报告展示、分享图生成 |
| admin-dashboard | 3002 | 80/admin/ (Nginx) | 数据统计、授权码管理、用户/测评管理 |
| backend | 3000 | 3000 (内部) | REST API、计分逻辑、报告生成 |
| mysql | 3306 | 3306 | 数据持久化 |

---

## 5. 后端架构

### 5.1 目录结构（MVC 风格）

```
backend/src/
├── app.js                      # 应用入口：中间件挂载、路由注册、DB 同步、定时任务
├── config/
│   └── index.js                # 环境变量集中管理（JWT、DB、限流、CORS）
├── constants/                  # 业务常量提取（重构新增）
│   ├── httpStatus.js           # HTTP 状态码常量
│   ├── errorMessages.js        # 错误消息常量
│   ├── assessment.js           # 测评相关常量（评分阈值、题目数等）
│   └── index.js                # 统一导出
├── controllers/
│   ├── assessmentController.js # 用户端接口：测评提交、授权码验证、报告获取
│   └── adminController.js      # 管理后台接口：统计、管理、导出
├── routes/
│   ├── assessment.js           # 公开路由 /api/v1/assessment/*
│   └── admin.js                # 受保护路由 /api/v1/admin/*
├── middleware/
│   ├── auth.js                 # JWT 校验（管理员）/ 访客 Token 校验（用户端）
│   ├── rateLimit.js            # 多维度限流中间件（IP、设备、接口级别）
│   └── errorHandler.js         # 集中式错误处理中间件 + AppError 类（重构新增）
├── models/
│   └── index.js                # Sequelize 初始化 + 模型定义 + 关联关系
├── services/                   # 业务逻辑层（重构新增）
│   ├── dataRetention.js        # 定时数据清理服务（30 天匿名数据保留）
│   ├── assessmentService.js    # 测评业务逻辑（计分、报告生成）
│   ├── adminService.js         # 管理员业务逻辑（统计、CRUD）
│   └── exportService.js        # 导出业务逻辑（Excel/JSON 导出）
├── utils/
│   ├── helpers.js              # 计分函数、JWT 工具、密码哈希、响应格式化
│   ├── asyncHandler.js         # 异步路由包装器（统一 try-catch）（重构新增）
│   ├── pagination.js           # 分页查询工具（重构新增）
│   ├── auditLog.js             # 审计日志辅助函数（重构新增）
│   └── logger.js               # 日志工具
├── data/
│   ├── reports.js              # 报告文本内容（10 种单版本报告 + 1 种组合报告）
│   └── assessmentMeta.js       # 测评元数据（版本名称、类型映射等）
└── __tests__/                  # Jest 测试套件
```

> **统一测试目录约定**：所有 3 个项目（backend、frontend-h5、admin-dashboard）的单元测试均统一存放在 `src/__tests__/` 目录下，保持结构一致性。

### 5.2 中间件处理链

请求进入 `app.js` 后按以下顺序处理：

```
Helmet (安全头)
  → CORS (跨域)
  → Morgan (日志)
  → express.json / urlencoded (解析)
  → express-rate-limit (通用限流，/api/)
  → Route Handlers (路由分发)
  → 404 Handler
  → Global Error Handler (AppError + errorHandler 中间件)
```

### 5.3 路由架构

#### 公开路由 (`/api/v1/assessment/*`)

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/auth/device` | 设备认证，获取访客 Token |
| GET | `/questions/:version` | 获取指定版本题目 |
| POST | `/assessments` | 提交测评答案 |
| GET | `/assessments/history` | 获取历史测评记录 |
| GET | `/assessments/:id` | 获取测评结果 |
| GET | `/assessments/by-auth-code/:code` | 通过授权码查找报告 |
| POST | `/auth-codes/validate` | 验证并绑定授权码 |
| GET | `/assessments/:id/sibling` | 查询同设备另一版本测评 |
| GET | `/assessments/:id/can-unlock-combo` | 检查组合报告解锁资格 |
| GET | `/assessments/:id/combo-report` | 获取亲子组合报告 |
| POST | `/assessments/:id/share-image` | 生成分享图片 |

#### 管理路由 (`/api/v1/admin/*`)

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/login` | 管理员登录 |
| POST | `/logout` | 管理员登出 |
| GET | `/dashboard/stats` | 统计总览 |
| GET | `/dashboard/trends` | 趋势数据 |
| GET | `/dashboard/distribution` | 分布数据 |
| POST | `/auth-codes` | 批量生成授权码 |
| GET | `/auth-codes` | 授权码列表 |
| DELETE | `/auth-codes/:id` | 删除授权码 |
| GET | `/users` | 用户列表 |
| GET | `/assessments` | 测评记录列表 |
| GET | `/export/assessments` | 导出测评记录 |
| GET | `/admins` | 管理员列表（超级管理员） |
| POST | `/admins` | 创建管理员（超级管理员） |
| DELETE | `/admins/:id` | 删除管理员（超级管理员） |

### 5.4 计分与报告生成

计分逻辑集中在 `utils/helpers.js`：

- `calculateChildResult(answers)` — 儿童版 15 题，Q4/Q5 为特殊计分规则
- `calculateTeenResult(answers)` — 青少年版 10 题，A=1/B=2/C=3
- `calculateParentResult(answers)` — 家长版 8 道计分题，按频次判定 4 种教育模式

报告内容目前为静态文本（`data/reports.js`），预留了动态模板化扩展接口。历史报告读取时实时根据最新模板重新渲染，确保内容更新后用户能看到最新版本。

---

## 6. 前端架构

### 6.1 H5 用户端 (`frontend-h5`)

#### 技术特点

- **框架**：Vue 3 Composition API + `<script setup>`
- **路由**：Vue Router 5（History 模式）
- **状态**：Pinia 3 管理测评状态、用户 Token、历史记录
- **设备指纹**：FingerprintJS 5 用于匿名用户识别与限流
- **样式**：Sass + CSS 变量实现三版本主题色切换（活力橙 / 电光蓝 / 深海蓝）

#### 目录结构

```
frontend-h5/src/
├── views/                  # 页面组件（Home, Assessment, Report, History, AuthCode...）
├── components/
│   ├── base/               # 基础组件：BaseButton, BaseCard, BaseModal, LoadingSpinner, ProgressBar
│   ├── report/             # 报告页子组件（重构提取）
│   │   ├── ReportHeader.vue
│   │   ├── ReportSummary.vue
│   │   ├── ReportSection.vue
│   │   ├── ReportAuthSection.vue
│   │   ├── ComboCard.vue
│   │   ├── ComboReport.vue
│   │   ├── ComboGuidanceSection.vue
│   │   ├── ComboPromoSection.vue
│   │   ├── ReportActions.vue
│   │   └── ShareModal.vue
│   └── AuthCodeInput.vue   # 共享授权码输入组件（重构提取）
├── composables/            # 组合式函数（重构新增）
│   ├── useImagePreload.js
│   ├── useAutoAdvance.js
│   └── useIdleTimeout.js
├── constants/              # 前端常量（重构新增）
│   └── themes.js           # 主题色常量
├── stores/                 # Pinia 状态管理
│   ├── assessment.js       # 测评状态
│   ├── auth.js             # 认证状态
│   └── index.js            # 统一导出
├── services/               # API 服务封装
│   └── api.service.js
├── utils/
│   ├── device.js           # 设备指纹
│   ├── storage.js          # localStorage 封装
│   ├── share-canvas.js     # 分享图片生成
│   └── progressStorage.js  # 答题进度存储（重构拆分）
├── router/                 # Vue Router 配置
└── main.js                 # 应用入口
```

#### 核心页面

| 页面 | 路径 | 说明 |
|------|------|------|
| 首页 | `/` | 版本选择、授权码入口 |
| 测评页 | `/assessment/:version` | 答题页面，支持进度本地保存 |
| 报告页 | `/report/:id` | 单版本报告展示 |
| 组合报告页 | `/combo-report/:id` | 亲子组合分析报告 |
| 历史记录 | `/history` | 已完成的测评列表 |

#### 本地存储策略

- **答题进度**：`sessionStorage` / `localStorage` 按版本隔离存储
- **访客 Token**：`localStorage` 持久化
- **多版本进度**：各版本独立 key，支持同时进行中

### 6.2 管理后台 (`admin-dashboard`)

#### 技术特点

- **框架**：Vue 3 + Element Plus 2
- **路由**：Vue Router 5
- **状态**：Pinia 管理管理员信息、权限
- **权限控制**：基于 JWT 的 RBAC，区分超级管理员与普通管理员

#### 核心模块

| 模块 | 功能 |
|------|------|
| 数据看板 | 总览统计、趋势图表、版本/类型分布 |
| 授权码管理 | 生成、列表、筛选、导出 |
| 用户管理 | 用户列表、详情、测评记录 |
| 测评记录 | 查询、详情、逻辑删除、恢复（超级管理员） |
| 管理员管理 | 仅超级管理员可见：创建、重置密码、删除 |

#### 目录结构

```
admin-dashboard/src/
├── views/                  # 页面视图（Dashboard, AuthCodes, Users, Assessments, Admins）
├── components/             # 共享组件（重构提取）
│   ├── FilterForm.vue      # 通用筛选表单
│   ├── DataTable.vue       # 通用数据表格
│   ├── StatCard.vue        # 统计卡片
│   └── PasswordConfirmDialog.vue  # 密码确认弹窗
├── composables/            # 组合式函数
│   └── useIdleTimeout.js   # 空闲超时检测
├── constants/              # 前端常量（重构新增）
│   └── versions.js         # 版本/状态选项常量
├── stores/                 # Pinia 状态管理
├── router/                 # Vue Router 配置
└── main.js                 # 应用入口
```

---

## 7. 数据架构

### 7.1 数据库模型

Sequelize 配置 `underscored: true`，JS 属性使用 camelCase，自动映射为数据库 snake_case 列。

```
┌─────────────┐       ┌─────────────────┐       ┌─────────────┐
│    users    │ 1---* │   assessments   │ *---1 │  auth_codes │
├─────────────┤       ├─────────────────┤       ├─────────────┤
│ id (PK)     │       │ id (PK)         │       │ id (PK)     │
│ visitorId   │       │ userId (FK)     │       │ code        │
│ ip          │       │ version         │       │ version     │
│ userAgent   │       │ answers (JSON)  │       │ status      │
│ source      │       │ score           │       │ assessmentId│
│ createdAt   │       │ typeResult      │       │ usedAt      │
│ updatedAt   │       │ authCodeId (FK) │       │ childUsedAt │
│ lastActiveAt│       │ reportContent   │       │ parentUsedAt│
└─────────────┘       │ isDeleted       │       │ createdAt   │
                      │ comboChildId    │       └─────────────┘
                      │ comboParentId   │
                      │ hasComboReport  │
                      │ createdAt       │
                      │ updatedAt       │
                      └─────────────────┘
                              │
                              │ 1---*
                              ▼
                       ┌─────────────┐
                       │  questions  │
                       ├─────────────┤
                       │ id (PK)     │
                       │ version     │
                       │ questionNo  │
                       │ content     │
                       │ options     │
                       │ illustration│
                       │ isBaseInfo  │
                       └─────────────┘
```

### 7.2 核心实体说明

| 实体 | 职责 | 关键字段 |
|------|------|----------|
| **User** | 匿名用户（基于设备指纹） | `visitorId`, `ip`, `source` |
| **Assessment** | 测评记录与结果 | `version`, `answers`, `score`, `typeResult`, `authCodeId` |
| **AuthCode** | 授权码全生命周期 | `code`, `version` (E/T/P/C), `status`, `usedAt` |
| **Question** | 三版本题目库 | `version`, `questionNo`, `options` (JSON) |
| **Admin** | 后台管理员 | `username`, `isSuperAdmin`, `isActive` |
| **AuditLog** | 管理员操作审计 | `action`, `targetType`, `details` (JSON) |
| **RateLimit** | 限流计数持久化 | `keyType`, `keyValue`, `count`, `resetAt` |

### 7.3 数据保留策略

| 数据类型 | 保留时长 | 处理方式 |
|----------|----------|----------|
| 用户数据（匿名）| 30 天 | 逻辑删除，90 天后物理删除 |
| 测评记录（匿名）| 30 天 | 逻辑删除，90 天后物理删除 |
| 授权码记录 | 永久 | 不删除 |
| 审计日志 | 2 年 | 定期清理 |
| 限流记录 | 24 小时 | 自动过期 |

---

## 8. 安全架构

### 8.1 认证与授权

#### 用户端（匿名）

- **设备指纹认证**：使用 FingerprintJS 生成 `visitorId`，后端校验后发放短期访客 Token
- **无用户密码**：完全匿名，无需注册登录即可答题
- **授权码机制**：报告查看通过一次性绑定授权码解锁，绑定后永久有效

#### 管理后台

- **JWT 认证**：`jsonwebtoken` 签发 Access Token（2 小时）+ Refresh Token（7 天）
- **RBAC 权限**：区分超级管理员与普通管理员
  - 超级管理员：可创建/删除管理员、重置他人密码
  - 普通管理员：仅可查看数据、修改自己密码
- **密码安全**：使用 `bcryptjs` 进行哈希存储

### 8.2 接口防护

| 防护层 | 实现 | 策略 |
|--------|------|------|
| 通用限流 | `express-rate-limit` | 单 IP 60 次/分钟 |
| 授权码验证限流 | 自定义中间件 | 单 IP 30 次/分钟 |
| 提交测评限流 | 自定义中间件 | 单设备 100 次/天 |
| 管理员登录限流 | 自定义中间件 | 5 分钟内最多 5 次失败尝试 |
| 管理员登录锁定 | 账号级别 | 连续失败5次锁定15分钟（`login_attempts` + `locked_until` 字段） |
| 安全头 | `helmet` | 基础 HTTP 安全头 |
| CORS | `cors` | 生产环境强制配置 `CORS_ORIGIN` |
| SQL 注入防护 | Sequelize 参数化查询 | 禁止裸 SQL |

### 8.2.1 管理员空闲超时

管理后台实现了客户端空闲超时检测机制，基于 `useIdleTimeout` 组合式函数：

| 阶段 | 触发时间 | 行为 |
|------|----------|------|
| **活跃检测** | 持续 | 监听 mousemove/keydown/click/touchstart 事件，更新最后活跃时间 |
| **预警弹窗** | 25 分钟 | 弹出倒计时弹窗，提示"继续操作"或"退出登录" |
| **自动登出** | 30 分钟 | 强制退出登录，清除本地认证信息，跳转至登录页 |
| **清理** | 组件卸载 | 移除所有事件监听器和定时器，避免内存泄漏 |

- **检测周期**：每60秒检查一次最后活跃时间
- **重置条件**：用户点击"继续操作"或产生新的活动事件
- **范围**：仅对已认证的管理员页面生效，未登录页面不启动检测

### 8.3 敏感配置校验

生产环境启动时，`config/index.js` 会强制校验：

- `JWT_SECRET` 不能为占位符（至少 32 位随机字符串）
- `CORS_ORIGIN` 必须设置
- 未满足条件时服务拒绝启动

---

## 9. 部署架构

### 9.1 Docker Compose 服务定义

```yaml
services:
  mysql:       # MySQL 8.1，持久化卷 + 初始化脚本
  backend:     # Node.js API，依赖 MySQL healthy
  frontend-h5: # Nginx 基础镜像，构建 H5 静态资源
  admin-dashboard: # Nginx 基础镜像，构建管理后台静态资源
  nginx:       # 反向代理，挂载前端 dist 目录与 nginx.conf
```

### 9.2 构建流程

1. **H5 与管理后台**：Vite 构建生成 `dist/` 目录
2. **后端**：单阶段 Dockerfile（`npm install` + `npm start`）
3. **Nginx**：挂载构建产物与配置文件，统一对外暴露 80/443

### 9.3 Nginx 路由分发

| Location | 上游服务 |
|----------|----------|
| `/` | `frontend-h5/dist`（H5 首页与前端路由）|
| `/admin/` | `admin-dashboard/dist`（管理后台）|
| `/api/` | `backend:3000`（API 代理，带真实 IP 转发）|
| 静态资源 | 长期缓存（1 年）|

---

## 10. 扩展性设计

### 10.1 水平扩展

后端为无状态服务，可通过以下方式水平扩展：

1. 增加多个 backend 实例（如 `:3000`, `:3001`, `:3002`）
2. 修改 Nginx `upstream backend` 为负载均衡配置
3. 数据库层面可引入只读副本分担查询压力

### 10.2 功能预留

| 预留点 | 当前状态 | 扩展方向 |
|--------|----------|----------|
| `reports` 表 | 已设计但未启用 | 后台可视化编辑报告模板 |
| 支付功能 | 已移除 | 后续对接抖音/淘宝等渠道 |
| 微信生态 | 已取消 | 保留纯 H5 架构，后续可重新接入 |
| 组合报告 | 同设备自动匹配 | 可扩展为手动绑定或跨设备关联 |

---

## 11. 关键技术决策

### 11.1 为什么不用 monorepo 工具？

- 3 个应用完全独立，无共享组件、无共享类型定义
- 简化构建与部署流程，每个应用可独立迭代
- 降低团队新成员的理解成本

### 11.2 为什么选择 Sequelize 而非外键？

- 数据库层面无外键约束，所有关联通过 Sequelize `hasMany` / `belongsTo` 在应用层管理
- 提升写性能，避免级联删除/更新的隐式行为
- 便于分库分表等后续扩展

### 11.3 为什么报告采用实时渲染？

- 报告内容存储在 `data/reports.js` 中，数据库 `report_content` 字段保留快照但读取时重新生成
- 模板更新后，用户查看历史报告也能看到最新内容
- 后续引入 `reports` 表动态模板时，无需迁移历史数据

### 11.4 为什么组合报告限定同设备？

- 完全匿名系统，无微信授权、无手机号、无家庭关系注册
- 同设备自动匹配是实现亲子关联的最简方案
- 在用户体验与系统复杂度之间取得平衡

---

## 12. 相关文档

- [API 接口设计文档](./api-spec.md)
- [数据库设计文档](./database-design.md)
- [部署手册](./deployment.md)
- [PRD 需求规格说明书](./PRD_需求规格说明书.md)
