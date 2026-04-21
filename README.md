# 少年学习动力觉醒测评系统

## 技术栈
- **前端H5**: Vue 3 + Vite + Pinia + Vue Router
- **后台管理**: Vue 3 + Vite + Element Plus + Pinia
- **后端API**: Node.js + Express + MySQL + Sequelize
- **数据库**: MySQL 8.1
- **部署**: Docker + Docker Compose

## 快速开始

### 环境要求
- Node.js >= 18
- MySQL 8.1
- Docker & Docker Compose（可选）

### 本地开发

```bash
# 1. 启动后端
cd backend && npm install && npm run dev     # http://localhost:3000

# 2. 启动 H5 前端
cd frontend-h5 && npm install && npm run dev  # http://localhost:3001

# 3. 启动后台管理
cd admin-dashboard && npm install && npm run dev  # http://localhost:3002
```

### 测试

#### 单元测试

```bash
# 后端测试 (Jest + Supertest) — 25 files, ~534 tests
cd backend && npm test

# H5 前端测试 (Vitest) — 10 files, ~164 tests
cd frontend-h5 && npm run test

# 后台管理测试 (Vitest) — 14 files, ~230 tests
cd admin-dashboard && npm run test
```

#### E2E 测试 (Playwright)

```bash
cd tests

# 安装依赖
npm install

# 运行全部测试
npx playwright test

# 运行指定模块
npx playwright test specs/h5/home/
npx playwright test specs/admin/auth/

# 生成 HTML 报告
npx playwright test --reporter=html
npx playwright show-report test-results

# 清理测试残留数据
node scripts/cleanup-test-data.js
```

> **注意**：运行 Playwright 测试前请确保 backend/.env 中 `NODE_ENV=development`，
> 否则生产环境的限流配置会导致测试失败。

### Docker 部署

```bash
cd docker && docker-compose up -d --build
```

## 项目目录结构

```
youth-motivation-assessment/
├── 📁 docs/                          # 文档
│   ├── 📁 technical/                 # 技术文档
│   │   ├── architecture.md           # 架构设计文档
│   │   ├── api-spec.md               # API接口规范
│   │   ├── database-design.md        # 数据库设计文档
│   │   ├── deployment.md             # 部署手册
│   │   ├── test-strategy.md          # 测试策略文档
│   │   └── user-guide.md             # 用户操作手册
│   ├── 📁 product/                   # 产品/需求文档
│   │   ├── PRD_需求规格说明书.md      # 需求规格说明书
│   │   ├── 少年学习动力觉醒测评系统 需求说明文档（最终版）.docx
│   │   ├── 1. 少年学习动力觉醒项目测评问卷【题目设置】.docx
│   │   └── 2.少年学习动力觉醒项目 线上测评系统 完整报告体系.docx
│   ├── 📁 design/                    # 设计文档
│   │   └── design-combo-guidance-card.md
│   ├── 📁 legal/                     # 法律合规文档
│   │   ├── 用户协议.md
│   │   └── 隐私政策.md
│   ├── 📁 project/                   # 项目管理/开发对接
│   │   └── 开发对接简版，子任务说明.docx
│   ├── 📁 assets/                    # 设计资源/图片素材
│   │   └── 📁 child-assessment-images/
│   │       └── ...                   # 儿童版配套图片
│   ├── 📁 superpowers/               # 开发规范与计划
│   │   ├── 📁 specs/                 # 技术/设计规范
│   │   └── 📁 plans/                 # 实施计划
│   ├── BACKLOG.md                    # 开发待办清单
│   └── README.md                     # 文档分类索引
├── 📁 backend/                       # 后端服务
│   ├── src/
│   │   ├── config/                   # 配置文件
│   │   ├── controllers/              # 控制器
│   │   ├── data/                     # 报告文案 & 测评元数据
│   │   ├── middleware/               # 中间件
│   │   ├── models/                   # 数据模型
│   │   ├── routes/                   # 路由
│   │   ├── services/                 # 业务逻辑
│   │   ├── utils/                    # 工具函数
│   │   └── app.js                    # 应用入口
│   ├── scripts/                      # 运维脚本（测试数据清理等）
│   ├── package.json
│   └── Dockerfile
├── 📁 frontend-h5/                   # H5前端
│   ├── src/
│   │   ├── assets/                   # 静态资源
│   │   ├── components/               # 公共组件
│   │   ├── views/                    # 页面
│   │   ├── stores/                   # Pinia状态管理
│   │   ├── router/                   # 路由
│   │   ├── utils/                    # 工具函数
│   │   └── main.js                   # 入口文件
│   ├── public/
│   ├── package.json
│   └── Dockerfile
├── 📁 admin-dashboard/               # 后台管理系统
│   ├── src/
│   │   ├── api/                      # API接口
│   │   ├── components/               # 组件
│   │   ├── composables/              # 组合式函数
│   │   ├── views/                    # 页面
│   │   ├── router/                   # 路由
│   │   ├── stores/                   # 状态管理
│   │   └── main.js
│   ├── package.json
│   └── Dockerfile
├── 📁 database/                      # 数据库
│   ├── migrations/                   # 迁移文件（001-003）
│   ├── seeds/                        # 种子数据
│   └── schema.sql                    # 完整表结构
├── 📁 docker/                        # Docker配置
│   ├── docker-compose.yml
│   └── nginx.conf
├── 📁 tests/                         # E2E 测试 (Playwright)
│   ├── specs/                        # 测试用例
│   │   ├── admin/                    # Admin 后台测试
│   │   └── h5/                       # H5 前端测试
│   ├── page-objects/                 # Page Object Model
│   ├── fixtures/                     # 测试数据
│   ├── utils/                        # 测试工具
│   └── scripts/                      # 独立工具脚本
├── AGENTS.md                         # AI 开发助手知识库
└── README.md                         # 本文件
```

## 核心功能模块

### 1. 测评系统
- 儿童版（15题）- 探险主题
- 青少年版（10题）- 闯关主题
- 家长版（11题）- 家庭教育主题

### 2. 授权码系统
- E码（儿童版）- 9.9元
- T码（青少年版）- 9.9元
- P码（家长版）- 9.9元
- C码（组合版）- 19.9元
- 授权码查询（按前缀 E/T/P/C 检索历史报告）

### 3. 报告系统
- 单版本报告（儿童3种 + 青少年3种 + 家长4种 = 10种）
- 亲子组合报告（4家长 × 3孩子 = 12种）
- 静态快照存储

### 4. 后台管理
- 数据统计（总览、趋势、分布）
- 授权码管理（生成、导出、查看）
- 用户管理（列表、详情）
- 测评记录管理（含超级管理员恢复已删除记录）
- 管理员账户管理（分级权限：超级管理员 / 普通管理员）
- 登录安全（5次失败锁定15分钟、25分钟空闲预警 / 30分钟自动登出）

### 5. 数据管理
- 数据保留策略（匿名化 + 定时清理）
- 部署时需按顺序执行数据库迁移（`database/migrations/001` ~ `003`）

## 部署架构

```
┌─────────────────────────────────────────────────────────┐
│                      Nginx (反向代理)                    │
│              ┌─────────────┬─────────────┐              │
│              │   frontend  │    admin    │              │
│              │     H5      │  dashboard  │              │
│              └──────┬──────┴──────┬──────┘              │
│                     │             │                     │
│              ┌──────┴─────────────┴──────┐              │
│              │       Backend API         │              │
│              │     (Node.js/Express)     │              │
│              └─────────────┬─────────────┘              │
│                            │                            │
│              ┌─────────────┴─────────────┐              │
│              │        MySQL 8.1          │              │
│              └───────────────────────────┘              │
└─────────────────────────────────────────────────────────┘
```

## 安全策略
- JWT Token认证（后台管理）
- 设备指纹（用户端）
- 接口限流（生产60次/分钟，开发600次/分钟）
- SQL注入防护（参数化查询）
- XSS防护（输入过滤+输出转义）
- 管理员登录防暴力破解（5次失败锁定15分钟）
- 管理后台空闲超时（25分钟预警，30分钟自动登出）

## 开发规范

开发前请务必阅读 `AGENTS.md`，包含：
- 代码风格规范（缩进、引号、分号、命名等）
- 前后端开发约定
- 数据库设计规范
- **测试要求**：功能/接口变更必须同步新增单元测试和 Playwright 用例
- **提交门禁**：提交前需通过 ESLint、单元测试；推送前需通过全部测试
- Sequelize 字段映射规范（camelCase ↔ snake_case）
- 调试输出：后端用 `src/utils/logger.js`，前端用 `@/utils/logger`，禁止直接 `console.log`

## 文档同步规范

凡是涉及功能调整（UI/UX变更、业务逻辑变更、新增功能），必须同步更新：
- `docs/product/PRD_需求规格说明书.md`
- 相关设计文档（`docs/superpowers/specs/`、`docs/superpowers/plans/`、`docs/technical/architecture.md`、`docs/technical/api-spec.md`）

详见 `docs/README.md` 了解文档分类索引。

## Known Issues & Development Notes

> **Important**: The following are known development-environment limitations. Do NOT apply to production deployments.

### Security Considerations

- **JWT_SECRET**: Defaults to `'your-secret-key-change-in-production'` placeholder in `backend/src/config/index.js`. The application throws an Error if this placeholder is used in production (non-development modes).

- **Admin Credentials**: Default admin login is `admin/admin123`. Change these credentials before any production deployment.

### Development Environment

- **No HTTPS**: Development environment does not use HTTPS. CORS_ORIGIN must match exactly (no wildcard relaxation).

### Git Hooks

- **Pre-commit / Pre-push**: Hooks exist in `scripts/git-hooks/` but are **not automatically installed**. Run:
  ```bash
  cp scripts/git-hooks/pre-commit .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
  cp scripts/git-hooks/pre-push .git/hooks/pre-push && chmod +x .git/hooks/pre-push
  ```

### Code Quality

- **ESLint Configuration**: The `frontend-h5` app uses `eslint.config.js` (flat config with @eslint/js + eslint-plugin-vue), while other apps in the monorepo may use different ESLint configuration styles.

### Behavior Documentation

- **Used Auth Codes**: Authorization codes that have already been used to access a report can still re-access the same report with the same assessmentId. This is intentional behavior for user convenience (permanent unlock after validation).
