# 添加缺失脚本文件实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 创建 `scripts/setup.sh` 和 `scripts/deploy.sh` 脚本文件，实现环境初始化和一键部署功能。

**Architecture:** 使用 Bash 脚本实现，遵循 POSIX 标准，包含系统依赖检查、环境配置、依赖安装、数据库初始化、前端构建、Docker 部署和健康检查等功能。

**Tech Stack:** Bash, Docker, Docker Compose, Node.js, npm

---

## 文件结构

```
scripts/
├── setup.sh          # 环境初始化脚本（新建）
├── deploy.sh         # 部署脚本（新建）
└── git-hooks/        # 已有 Git Hooks 目录
```

---

## Task 1: 创建 setup.sh 脚本

**Files:**
- Create: `scripts/setup.sh`

**设计规范参考:** `docs/superpowers/specs/2026-04-21-setup-deploy-scripts-design.md`

- [ ] **Step 1: 创建脚本文件头部和颜色定义**

```bash
#!/usr/bin/env bash

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
info() { echo -e "${BLUE}[INFO]${NC} $*"; }
success() { echo -e "${GREEN}[SUCCESS]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }
```

- [ ] **Step 2: 添加版本检查和帮助信息**

```bash
# Check bash version
if [[ "${BASH_VERSINFO[0]}" -lt 4 ]]; then
    error "Bash 4.0+ is required"
fi

# Show help
show_help() {
    cat << EOF
Usage: $(basename "$0") [OPTIONS]

环境初始化脚本 - 少年学习动力觉醒测评系统

OPTIONS:
    --skip-checks       跳过系统依赖检查
    --skip-db           跳过数据库初始化
    -h, --help          显示帮助信息

EXAMPLES:
    ./scripts/setup.sh              # 完整初始化
    ./scripts/setup.sh --skip-db    # 跳过数据库初始化
EOF
}
```

- [ ] **Step 3: 添加命令行参数解析**

```bash
# Parse arguments
SKIP_CHECKS=false
SKIP_DB=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --skip-checks)
            SKIP_CHECKS=true
            shift
            ;;
        --skip-db)
            SKIP_DB=true
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            ;;
    esac
done
```

- [ ] **Step 4: 添加系统依赖检查函数**

```bash
# Check if command exists
check_command() {
    command -v "$1" >/dev/null 2>&1
}

# Check Node.js version
check_node_version() {
    local version
    version=$(node --version | sed 's/v//')
    local major
    major=$(echo "$version" | cut -d. -f1)
    if [[ "$major" -lt 18 ]]; then
        error "Node.js 18+ is required, found $version"
    fi
    success "Node.js version: $version"
}

# Check system dependencies
check_dependencies() {
    info "Checking system dependencies..."
    
    # Check Node.js
    if ! check_command node; then
        error "Node.js is not installed. Please install Node.js 18+"
    fi
    check_node_version
    
    # Check npm
    if ! check_command npm; then
        error "npm is not installed"
    fi
    success "npm is installed"
    
    # Check MySQL (optional)
    if check_command mysql; then
        success "MySQL client is installed"
    else
        warn "MySQL client not found (optional if using Docker)"
    fi
    
    # Check Docker (optional)
    if check_command docker; then
        success "Docker is installed"
        if check_command docker-compose; then
            success "Docker Compose is installed"
        else
            warn "Docker Compose not found (optional)"
        fi
    else
        warn "Docker not found (optional)"
    fi
}
```

- [ ] **Step 5: 添加环境文件创建函数**

```bash
# Setup environment file
setup_env() {
    info "Setting up environment file..."
    
    if [[ -f ".env" ]]; then
        warn ".env file already exists, skipping creation"
        return
    fi
    
    if [[ -f ".env.example" ]]; then
        cp .env.example .env
        success "Created .env from .env.example"
        warn "Please edit .env file and configure your settings"
    else
        warn ".env.example not found, creating minimal .env"
        cat > .env << 'EOF'
# Database
MYSQL_ROOT_PASSWORD=your_secure_root_password
MYSQL_DATABASE=youth_motivation
MYSQL_USER=app_user
MYSQL_PASSWORD=your_secure_password

# Backend
NODE_ENV=development
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=app_user
DB_PASSWORD=your_secure_password
DB_NAME=youth_motivation
JWT_SECRET=your-secret-key-change-in-production
CORS_ORIGIN=http://localhost:3001

# Rate Limiting (development)
RATE_LIMIT_MAX=600
EOF
        success "Created minimal .env file"
        warn "Please edit .env file and configure your settings"
    fi
}
```

- [ ] **Step 6: 添加依赖安装函数**

```bash
# Install dependencies for a project
install_deps() {
    local dir=$1
    local name=$2
    
    info "Installing dependencies for $name..."
    
    if [[ ! -d "$dir" ]]; then
        error "Directory not found: $dir"
    fi
    
    cd "$dir" || error "Failed to enter directory: $dir"
    
    if [[ -f "package.json" ]]; then
        npm install || error "Failed to install dependencies for $name"
        success "Dependencies installed for $name"
    else
        warn "No package.json found in $dir"
    fi
    
    cd - >/dev/null || error "Failed to return to project root"
}

# Install all dependencies
install_all_deps() {
    info "Installing project dependencies..."
    
    install_deps "backend" "Backend API"
    install_deps "frontend-h5" "H5 Frontend"
    install_deps "admin-dashboard" "Admin Dashboard"
}
```

- [ ] **Step 7: 添加数据库初始化函数**

```bash
# Initialize database
init_database() {
    info "Initializing database..."
    
    cd backend || error "Failed to enter backend directory"
    
    # Check if .env exists
    if [[ ! -f ".env" ]]; then
        warn "No .env file found in backend, database initialization may fail"
    fi
    
    # Run seed script
    if [[ -f "scripts/seed.js" ]]; then
        node scripts/seed.js || error "Database seeding failed"
        success "Database initialized successfully"
    else
        warn "Seed script not found, skipping database initialization"
    fi
    
    cd - >/dev/null || error "Failed to return to project root"
}
```

- [ ] **Step 8: 添加主执行逻辑和成功提示**

```bash
# Main execution
main() {
    echo "================================"
    echo "  Youth Motivation Assessment"
    echo "  Environment Setup"
    echo "================================"
    echo
    
    # Get project root
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
    cd "$PROJECT_ROOT" || error "Failed to enter project root"
    
    info "Project root: $PROJECT_ROOT"
    echo
    
    # Check dependencies
    if [[ "$SKIP_CHECKS" == false ]]; then
        check_dependencies
        echo
    fi
    
    # Setup environment
    setup_env
    echo
    
    # Install dependencies
    install_all_deps
    echo
    
    # Initialize database
    if [[ "$SKIP_DB" == false ]]; then
        init_database
        echo
    fi
    
    # Success message
    echo "================================"
    success "Setup completed successfully!"
    echo "================================"
    echo
    echo "Next steps:"
    echo "  1. Edit .env file if you haven't already"
    echo "  2. Start development servers:"
    echo "     - Backend:    cd backend && npm run dev"
    echo "     - H5:         cd frontend-h5 && npm run dev"
    echo "     - Admin:      cd admin-dashboard && npm run dev"
    echo "  3. Or deploy with Docker:"
    echo "     - ./scripts/deploy.sh"
    echo
}

# Run main function
main "$@"
```

- [ ] **Step 9: 添加执行权限并验证语法**

```bash
chmod +x scripts/setup.sh
bash -n scripts/setup.sh
```

Expected: 无输出（语法正确）

---

## Task 2: 创建 deploy.sh 脚本

**Files:**
- Create: `scripts/deploy.sh`

- [ ] **Step 1: 创建脚本文件头部和颜色定义**

```bash
#!/usr/bin/env bash

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Helper functions
info() { echo -e "${BLUE}[INFO]${NC} $*"; }
success() { echo -e "${GREEN}[SUCCESS]${NC} $*"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }
```

- [ ] **Step 2: 添加版本检查和帮助信息**

```bash
# Check bash version
if [[ "${BASH_VERSINFO[0]}" -lt 4 ]]; then
    error "Bash 4.0+ is required"
fi

# Show help
show_help() {
    cat << EOF
Usage: $(basename "$0") [OPTIONS]

部署脚本 - 少年学习动力觉醒测评系统

OPTIONS:
    --skip-build        跳过前端构建
    --skip-health-check 跳过健康检查
    -h, --help          显示帮助信息

EXAMPLES:
    ./scripts/deploy.sh                    # 完整部署流程
    ./scripts/deploy.sh --skip-build       # 跳过构建（已构建过）
    ./scripts/deploy.sh --skip-health-check # 跳过健康检查
EOF
}
```

- [ ] **Step 3: 添加命令行参数解析**

```bash
# Parse arguments
SKIP_BUILD=false
SKIP_HEALTH_CHECK=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --skip-build)
            SKIP_BUILD=true
            shift
            ;;
        --skip-health-check)
            SKIP_HEALTH_CHECK=true
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            error "Unknown option: $1"
            ;;
    esac
done
```

- [ ] **Step 4: 添加 Docker 检查函数**

```bash
# Check Docker and Docker Compose
check_docker() {
    info "Checking Docker environment..."
    
    if ! command -v docker >/dev/null 2>&1; then
        error "Docker is not installed"
    fi
    success "Docker is installed"
    
    if ! command -v docker-compose >/dev/null 2>&1; then
        error "Docker Compose is not installed"
    fi
    success "Docker Compose is installed"
    
    # Check if Docker daemon is running
    if ! docker info >/dev/null 2>&1; then
        error "Docker daemon is not running"
    fi
    success "Docker daemon is running"
}
```

- [ ] **Step 5: 添加前端构建函数**

```bash
# Build frontend
build_frontend() {
    local dir=$1
    local name=$2
    
    info "Building $name..."
    
    if [[ ! -d "$dir" ]]; then
        error "Directory not found: $dir"
    fi
    
    cd "$dir" || error "Failed to enter directory: $dir"
    
    if [[ -f "package.json" ]]; then
        npm run build || error "Failed to build $name"
        success "$name built successfully"
    else
        error "No package.json found in $dir"
    fi
    
    cd - >/dev/null || error "Failed to return to project root"
}

# Build all frontends
build_all_frontends() {
    info "Building frontends..."
    
    build_frontend "frontend-h5" "H5 Frontend"
    build_frontend "admin-dashboard" "Admin Dashboard"
}
```

- [ ] **Step 6: 添加 Docker 部署函数**

```bash
# Deploy with Docker Compose
deploy_docker() {
    info "Deploying with Docker Compose..."
    
    cd docker || error "Failed to enter docker directory"
    
    # Check if .env exists
    if [[ ! -f ".env" ]] && [[ ! -f "../.env" ]]; then
        warn "No .env file found. Make sure environment variables are set."
    fi
    
    # Pull latest images and build
    docker-compose pull || warn "Some images could not be pulled"
    
    # Build and start services
    docker-compose up -d --build || error "Docker deployment failed"
    
    success "Docker containers started"
    
    cd - >/dev/null || error "Failed to return to project root"
}
```

- [ ] **Step 7: 添加健康检查函数**

```bash
# Wait for service to be ready
wait_for_service() {
    local url=$1
    local name=$2
    local max_attempts=${3:-30}
    local wait_time=${4:-2}
    
    info "Waiting for $name to be ready..."
    
    local attempt=1
    while [[ $attempt -le $max_attempts ]]; do
        if curl -sf "$url" >/dev/null 2>&1; then
            success "$name is ready"
            return 0
        fi
        
        echo "  Attempt $attempt/$max_attempts..."
        sleep "$wait_time"
        ((attempt++))
    done
    
    error "$name failed to start after $max_attempts attempts"
}

# Health check
health_check() {
    info "Running health checks..."
    
    # Check container status
    cd docker || error "Failed to enter docker directory"
    
    echo
    echo "Container Status:"
    echo "-----------------"
    docker-compose ps
    echo
    
    cd - >/dev/null || error "Failed to return to project root"
    
    # Wait for backend
    wait_for_service "http://localhost:3000/health" "Backend API" 30 2
    
    success "All health checks passed"
}
```

- [ ] **Step 8: 添加部署状态显示函数**

```bash
# Show deployment status
show_status() {
    echo
    echo "================================"
    echo "  Deployment Status"
    echo "================================"
    echo
    
    # Show container status
    cd docker || error "Failed to enter docker directory"
    
    echo "Services:"
    echo "---------"
    docker-compose ps
    
    echo
    echo "Access URLs:"
    echo "------------"
    echo "  H5 Frontend:    http://localhost"
    echo "  Admin Dashboard: http://localhost/admin"
    echo "  Backend API:    http://localhost:3000"
    echo "  API Health:     http://localhost:3000/health"
    echo
    
    echo "Useful Commands:"
    echo "----------------"
    echo "  View logs:      cd docker && docker-compose logs -f"
    echo "  Stop services:  cd docker && docker-compose down"
    echo "  Restart:        cd docker && docker-compose restart"
    echo
    
    cd - >/dev/null || error "Failed to return to project root"
}
```

- [ ] **Step 9: 添加主执行逻辑**

```bash
# Main execution
main() {
    echo "================================"
    echo "  Youth Motivation Assessment"
    echo "  Deployment"
    echo "================================"
    echo
    
    # Get project root
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
    cd "$PROJECT_ROOT" || error "Failed to enter project root"
    
    info "Project root: $PROJECT_ROOT"
    echo
    
    # Check Docker
    check_docker
    echo
    
    # Build frontends
    if [[ "$SKIP_BUILD" == false ]]; then
        build_all_frontends
        echo
    else
        info "Skipping frontend build"
        echo
    fi
    
    # Deploy
    deploy_docker
    echo
    
    # Health check
    if [[ "$SKIP_HEALTH_CHECK" == false ]]; then
        health_check
        echo
    else
        info "Skipping health check"
        echo
    fi
    
    # Show status
    show_status
    
    # Success message
    echo "================================"
    success "Deployment completed successfully!"
    echo "================================"
    echo
}

# Run main function
main "$@"
```

- [ ] **Step 10: 添加执行权限并验证语法**

```bash
chmod +x scripts/deploy.sh
bash -n scripts/deploy.sh
```

Expected: 无输出（语法正确）

---

## Task 3: 创建 .env.example 文件（如果不存在）

**Files:**
- Create: `.env.example`（如果不存在）

- [ ] **Step 1: 检查 .env.example 是否存在**

```bash
test -f .env.example && echo "exists" || echo "not exists"
```

- [ ] **Step 2: 如果不存在，创建 .env.example**

```bash
cat > .env.example << 'EOF'
# ============================================
# 少年学习动力觉醒测评系统 - 环境变量配置示例
# ============================================
# 复制此文件为 .env 并根据实际情况修改
# cp .env.example .env

# --------------------------------------------
# 数据库配置 (MySQL)
# --------------------------------------------
MYSQL_ROOT_PASSWORD=your_secure_root_password
MYSQL_DATABASE=youth_motivation
MYSQL_USER=app_user
MYSQL_PASSWORD=your_secure_password

# --------------------------------------------
# 后端服务配置
# --------------------------------------------
NODE_ENV=development
PORT=3000

# 数据库连接
DB_HOST=localhost
DB_PORT=3306
DB_USER=app_user
DB_PASSWORD=your_secure_password
DB_NAME=youth_motivation

# JWT 密钥（生产环境必须修改！）
JWT_SECRET=your-secret-key-change-in-production

# CORS 配置
CORS_ORIGIN=http://localhost:3001

# --------------------------------------------
# 限流配置（开发环境）
# --------------------------------------------
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=600

# --------------------------------------------
# 测评限制配置
# --------------------------------------------
ASSESSMENT_DAILY_LIMIT=100
TEMP_ID_LIMIT=10
IP_DAILY_LIMIT=50
EOF
```

- [ ] **Step 3: 验证文件创建成功**

```bash
test -f .env.example && success ".env.example created" || error "Failed to create .env.example"
```

---

## Task 4: 验证脚本功能

**Files:**
- Test: `scripts/setup.sh`
- Test: `scripts/deploy.sh`

- [ ] **Step 1: 验证脚本帮助信息**

```bash
./scripts/setup.sh --help
```

Expected: 显示帮助信息

```bash
./scripts/deploy.sh --help
```

Expected: 显示帮助信息

- [ ] **Step 2: 验证脚本语法（再次确认）**

```bash
bash -n scripts/setup.sh && echo "setup.sh: OK"
bash -n scripts/deploy.sh && echo "deploy.sh: OK"
```

Expected: 
```
setup.sh: OK
deploy.sh: OK
```

- [ ] **Step 3: 检查文件权限**

```bash
ls -la scripts/*.sh
```

Expected: 显示 `-rwxr-xr-x` 权限

---

## Task 5: 更新文档（可选）

**Files:**
- Read: `README.md`

- [ ] **Step 1: 检查 README 中脚本引用**

```bash
grep -n "setup.sh\|deploy.sh" README.md
```

Expected: 找到引用（README 已提到这两个脚本）

- [ ] **Step 2: 确认脚本创建后引用生效**

脚本已创建，README 中的引用现在有效。

---

## 总结

实施完成后，项目将拥有：

1. `scripts/setup.sh` - 环境初始化脚本
2. `scripts/deploy.sh` - 部署脚本
3. `.env.example` - 环境变量示例文件（如不存在）

用户可以通过以下命令使用：

```bash
# 初始化环境
./scripts/setup.sh

# 部署应用
./scripts/deploy.sh
```
