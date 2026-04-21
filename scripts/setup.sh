# 少年学习动力觉醒测评系统 - 环境初始化脚本
# 检查并安装必要的依赖和环境

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 打印函数
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo ""
    echo "========================================"
    echo "  $1"
    echo "========================================"
    echo ""
}

# 检查 Node.js (>=18)
check_nodejs() {
    print_header "检查 Node.js"
    
    if command -v node &> /dev/null; then
        NODE_VERSION=$(node -v | cut -d'v' -f2)
        NODE_MAJOR=$(echo $NODE_VERSION | cut -d'.' -f1)
        
        if [ "$NODE_MAJOR" -ge 18 ]; then
            print_info "Node.js 版本: $NODE_VERSION ✓"
        else
            print_error "Node.js 版本过低 ($NODE_VERSION)，需要 >= 18"
            print_info "请访问 https://nodejs.org/ 下载安装最新 LTS 版本"
            exit 1
        fi
    else
        print_error "未检测到 Node.js"
        print_info "请访问 https://nodejs.org/ 下载安装 Node.js 18+"
        exit 1
    fi
}

# 检查 npm
check_npm() {
    print_header "检查 npm"
    
    if command -v npm &> /dev/null; then
        NPM_VERSION=$(npm -v)
        print_info "npm 版本: $NPM_VERSION ✓"
    else
        print_error "未检测到 npm"
        print_info "npm 通常随 Node.js 一起安装，请重新安装 Node.js"
        exit 1
    fi
}

# 检查 MySQL
check_mysql() {
    print_header "检查 MySQL"
    
    if command -v mysql &> /dev/null; then
        MYSQL_VERSION=$(mysql --version | awk '{print $3}' | sed 's/,//')
        print_info "MySQL 版本: $MYSQL_VERSION ✓"
    else
        print_warn "未检测到 MySQL 客户端"
        print_info "请确保 MySQL 服务已安装并运行"
        print_info "Ubuntu/Debian: sudo apt-get install mysql-server"
        print_info "macOS: brew install mysql"
        print_info "或使用 Docker 运行 MySQL"
    fi
}

# 检查 Docker
check_docker() {
    print_header "检查 Docker"
    
    if command -v docker &> /dev/null; then
        DOCKER_VERSION=$(docker --version | awk '{print $3}' | sed 's/,//')
        print_info "Docker 版本: $DOCKER_VERSION ✓"
        
        # 检查 Docker 是否运行
        if docker info &> /dev/null; then
            print_info "Docker 服务正在运行 ✓"
        else
            print_warn "Docker 服务未运行"
            print_info "请启动 Docker 服务: sudo systemctl start docker"
        fi
        
        # 检查 Docker Compose
        if command -v docker-compose &> /dev/null; then
            COMPOSE_VERSION=$(docker-compose --version | awk '{print $3}' | sed 's/,//')
            print_info "Docker Compose 版本: $COMPOSE_VERSION ✓"
        elif docker compose version &> /dev/null; then
            print_info "Docker Compose (plugin) 已安装 ✓"
        else
            print_warn "未检测到 Docker Compose"
            print_info "请安装 Docker Compose: https://docs.docker.com/compose/install/"
        fi
    else
        print_warn "未检测到 Docker"
        print_info "请安装 Docker: https://docs.docker.com/get-docker/"
        print_info "或使用包管理器安装"
    fi
}

# 创建 .env 文件
create_env_file() {
    print_header "检查 .env 文件"
    
    if [ -f "backend/.env" ]; then
        print_info "backend/.env 文件已存在"
    else
        print_info "创建 backend/.env 文件..."
        cat > backend/.env << 'EOF'
# 数据库配置
DB_HOST=localhost
DB_PORT=3306
DB_NAME=youth_motivation
DB_USER=root
DB_PASSWORD=your_password

# JWT 配置
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRES_IN=7d

# 服务器配置
PORT=3000
NODE_ENV=development

# CORS 配置
CORS_ORIGIN=http://localhost:3001,http://localhost:3002

# 日志级别
LOG_LEVEL=debug
EOF
        print_info "backend/.env 文件已创建"
        print_warn "请编辑 backend/.env 文件，设置正确的数据库密码和 JWT 密钥"
    fi
}

# 安装依赖
install_dependencies() {
    print_header "安装项目依赖"
    
    # 安装 backend 依赖
    if [ -d "backend" ]; then
        print_info "安装 backend 依赖..."
        cd backend
        npm install
        cd ..
        print_info "backend 依赖安装完成 ✓"
    else
        print_warn "backend 目录不存在，跳过"
    fi
    
    # 安装 frontend-h5 依赖
    if [ -d "frontend-h5" ]; then
        print_info "安装 frontend-h5 依赖..."
        cd frontend-h5
        npm install
        cd ..
        print_info "frontend-h5 依赖安装完成 ✓"
    else
        print_warn "frontend-h5 目录不存在，跳过"
    fi
    
    # 安装 admin-dashboard 依赖
    if [ -d "admin-dashboard" ]; then
        print_info "安装 admin-dashboard 依赖..."
        cd admin-dashboard
        npm install
        cd ..
        print_info "admin-dashboard 依赖安装完成 ✓"
    else
        print_warn "admin-dashboard 目录不存在，跳过"
    fi
}

# 主函数
main() {
    print_header "少年学习动力觉醒测评系统 - 环境初始化"
    
    # 获取脚本所在目录
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    cd "$SCRIPT_DIR/.."
    
    print_info "工作目录: $(pwd)"
    
    # 执行检查
    check_nodejs
    check_npm
    check_mysql
    check_docker
    create_env_file
    install_dependencies
    
    print_header "初始化完成"
    print_info "环境初始化成功！"
    echo ""
    print_info "下一步操作："
    print_info "1. 编辑 backend/.env 文件，配置数据库连接信息"
    print_info "2. 初始化数据库: cd backend && npx sequelize-cli db:create && npx sequelize-cli db:migrate"
    print_info "3. 启动开发服务器:"
    print_info "   - 后端: cd backend && npm run dev"
    print_info "   - H5前端: cd frontend-h5 && npm run dev"
    print_info "   - 管理后台: cd admin-dashboard && npm run dev"
    print_info "4. 或使用 Docker 部署: ./scripts/deploy.sh"
    echo ""
}

# 运行主函数
main
