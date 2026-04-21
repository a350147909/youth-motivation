# 脚本文件设计规范

**日期**: 2026-04-21
**主题**: setup.sh 与 deploy.sh 脚本设计
**状态**: 待审核

---

## 1. 背景

README.md 引用了 `scripts/setup.sh` 和 `scripts/deploy.sh`，但这两个脚本文件不存在。需要创建它们以完善项目的基础设施。

## 2. 设计目标

- 提供一键环境初始化能力
- 提供一键部署能力
- 不硬编码敏感信息
- 尽量通用，不假设特定操作系统

## 3. 方案选择

选择 **Bash 脚本方案**，原因：
- 项目主要部署在 Linux/Docker 环境
- 脚本逻辑简单，Bash 足够表达
- 符合 DevOps 惯例
- 无需额外依赖（Node.js 脚本需要 Node 环境才能运行 setup）

## 4. setup.sh 设计

### 4.1 功能清单

1. **系统依赖检查**
   - Node.js >= 18
   - npm
   - MySQL（可选，如果使用 Docker）
   - Docker & Docker Compose（可选）

2. **环境文件创建**
   - 从 `.env.example` 复制为 `.env`（如果不存在）
   - 提示用户编辑 `.env` 文件

3. **依赖安装**
   - backend: `cd backend && npm install`
   - frontend-h5: `cd frontend-h5 && npm install`
   - admin-dashboard: `cd admin-dashboard && npm install`

4. **数据库初始化**
   - 运行 `cd backend && node scripts/seed.js`
   - 初始化题目数据、默认管理员、示例授权码

5. **成功提示**
   - 显示各服务启动命令
   - 显示访问地址

### 4.2 命令行参数

```bash
./scripts/setup.sh [选项]

选项:
  --skip-checks       跳过系统依赖检查
  --skip-db           跳过数据库初始化
  -h, --help          显示帮助信息
```

### 4.3 执行流程

```
检查 Bash 版本 >= 4.0
  ↓
解析命令行参数
  ↓
检查系统依赖（Node.js, npm, MySQL, Docker）
  ↓
创建 .env 文件（从 .env.example 复制）
  ↓
安装后端依赖
  ↓
安装 H5 前端依赖
  ↓
安装管理后台依赖
  ↓
初始化数据库（运行 seed.js）
  ↓
显示成功消息和下一步指引
```

## 5. deploy.sh 设计

### 5.1 功能清单

1. **构建前端**
   - frontend-h5: `cd frontend-h5 && npm run build`
   - admin-dashboard: `cd admin-dashboard && npm run build`

2. **Docker 部署**
   - `cd docker && docker-compose up -d --build`

3. **健康检查**
   - 检查容器状态：`docker-compose ps`
   - 测试 API 健康端点：`curl http://localhost:3000/health`
   - 等待服务就绪（带超时）

4. **部署状态**
   - 显示各服务访问地址
   - 显示容器状态

### 5.2 命令行参数

```bash
./scripts/deploy.sh [选项]

选项:
  --skip-build        跳过前端构建
  --skip-health-check 跳过健康检查
  -h, --help          显示帮助信息
```

### 5.3 执行流程

```
检查 Bash 版本 >= 4.0
  ↓
解析命令行参数
  ↓
检查 Docker 和 Docker Compose 是否安装
  ↓
构建 H5 前端
  ↓
构建管理后台
  ↓
Docker Compose 部署
  ↓
等待服务启动
  ↓
健康检查
  ↓
显示部署状态
```

## 6. 技术规范

### 6.1 通用规范

- **Shebang**: `#!/usr/bin/env bash`
- **Bash 版本要求**: >= 4.0（支持关联数组等特性）
- **严格模式**: `set -euo pipefail`
- **彩色输出**: 使用 ANSI 颜色代码提升可读性
- **错误处理**: 每个命令检查返回值，失败时退出并显示错误

### 6.2 颜色定义

```bash
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color
```

### 6.3 辅助函数

```bash
# 打印信息
info() { echo -e "${BLUE}[INFO]${NC} $*"; }

# 打印成功
success() { echo -e "${GREEN}[SUCCESS]${NC} $*"; }

# 打印警告
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }

# 打印错误并退出
error() { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

# 检查命令是否存在
check_command() { command -v "$1" >/dev/null 2>&1; }

# 检查版本是否满足要求
check_version() { ... }
```

## 7. 安全考虑

- 不硬编码密码、密钥等敏感信息
- `.env` 文件从 `.env.example` 复制，提示用户修改默认值
- 不将敏感信息输出到日志

## 8. 文件位置

```
scripts/
├── setup.sh          # 环境初始化脚本
├── deploy.sh         # 部署脚本
└── git-hooks/        # 已有 Git Hooks
```

## 9. 测试要求

- 脚本创建后需添加执行权限：`chmod +x scripts/setup.sh scripts/deploy.sh`
- 测试脚本可执行：`bash -n scripts/setup.sh` 和 `bash -n scripts/deploy.sh`
- 验证脚本语法正确

## 10. 与现有文档的关联

- README.md 中引用了这两个脚本，创建后引用将生效
- docs/technical/deployment.md 中的部署流程可以与 deploy.sh 结合

---

*文档版本: v1.0*
*最后更新: 2026-04-21*
