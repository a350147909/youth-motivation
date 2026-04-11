# 少年学习动力觉醒测评系统 - 项目结构1

## 技术栈
- **前端H5**: Vue 3 + Vite + Pinia + Vue Router
- **后台管理**: Vue 3 + Vite + Element Plus + Pinia
- **后端API**: Node.js + Express + MySQL + Sequelize
- **数据库**: MySQL 8.1
- **部署**: Docker + Docker Compose

## 项目目录结构

```
youth-motivation-assessment/
├── 📁 docs/                          # 文档
│   ├── architecture.md               # 架构设计文档
│   ├── api-spec.md                   # API接口规范
│   └── deployment.md                 # 部署手册
├── 📁 backend/                       # 后端服务
│   ├── src/
│   │   ├── config/                   # 配置文件
│   │   ├── controllers/              # 控制器
│   │   ├── middleware/               # 中间件
│   │   ├── models/                   # 数据模型
│   │   ├── routes/                   # 路由
│   │   ├── services/                 # 业务逻辑
│   │   ├── utils/                    # 工具函数
│   │   └── app.js                    # 应用入口
│   ├── tests/                        # 测试文件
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
│   │   ├── views/                    # 页面
│   │   ├── router/                   # 路由
│   │   ├── stores/                   # 状态管理
│   │   └── main.js
│   ├── package.json
│   └── Dockerfile
├── 📁 database/                      # 数据库
│   ├── migrations/                   # 迁移文件
│   ├── seeds/                        # 种子数据
│   └── schema.sql                    # 完整表结构
├── 📁 docker/                        # Docker配置
│   ├── docker-compose.yml
│   └── nginx.conf
└── 📁 docker/                        # Docker配置
    ├── docker-compose.yml
    └── nginx.conf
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

### 3. 报告系统
- 单版本报告（3种类型 × 3版本 = 9种）
- 亲子组合报告（4家长 × 3孩子 = 12种）
- 静态快照存储

### 4. 后台管理
- 数据统计（总览、趋势、分布）
- 授权码管理（生成、导出、查看）
- 用户管理（列表、详情）
- 测评记录管理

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
- 接口限流（60次/分钟）
- SQL注入防护（参数化查询）
- XSS防护（输入过滤+输出转义）
