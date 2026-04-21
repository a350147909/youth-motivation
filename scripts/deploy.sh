# 少年学习动力觉醒测评系统 - 部署脚本
# 构建前端应用并使用 Docker Compose 部署

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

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

print_step() {
    echo -e "${BLUE}[STEP]${NC} $1"
}

print_header() {
    echo ""
    echo "========================================"
    echo "  $1"
    echo "========================================"
    echo ""
}

# 构建 frontend-h5
build_frontend_h5() {
    print_header "构建 frontend-h5"
    
    if [ ! -d "frontend-h5" ]; then
        print_error "frontend-h5 目录不存在"
        return 1
    fi
    
    cd frontend-h5
    
    print_step "安装依赖..."
    npm install
    
    print_step "构建生产版本..."
    npm run build
    
    if [ $? -eq 0 ]; then
        print_info "frontend-h5 构建成功 ✓"
    else
        print_error "frontend-h5 构建失败"
        cd ..
        return 1
    fi
    
    cd ..
}

# 构建 admin-dashboard
build_admin_dashboard() {
    print_header "构建 admin-dashboard"
    
    if [ ! -d "admin-dashboard" ]; then
        print_error "admin-dashboard 目录不存在"
        return 1
    fi
    
    cd admin-dashboard
    
    print_step "安装依赖..."
    npm install
    
    print_step "构建生产版本..."
    npm run build
    
    if [ $? -eq 0 ]; then
        print_info "admin-dashboard 构建成功 ✓"
    else
        print_error "admin-dashboard 构建失败"
        cd ..
        return 1
    fi
    
    cd ..
}

# 使用 Docker Compose 部署
deploy_with_docker() {
    print_header "Docker Compose 部署"
    
    if [ ! -d "docker" ]; then
        print_error "docker 目录不存在"
        return 1
    fi
    
    cd docker
    
    print_step "检查 Docker 服务..."
    if ! docker info > /dev/null 2>&1; then
        print_error "Docker 服务未运行"
        print_info "请启动 Docker 服务: sudo systemctl start docker"
        cd ..
        return 1
    fi
    
    print_step "停止现有容器..."
    docker-compose down 2> /dev/null || true
    
    print_step "拉取最新镜像..."
    docker-compose pull 2> /dev/null || print_warn "部分镜像拉取失败，将使用本地构建"
    
    print_step "构建并启动服务..."
    docker-compose up -d --build
    
    if [ $? -eq 0 ]; then
        print_info "Docker Compose 部署成功 ✓"
    else
        print_error "Docker Compose 部署失败"
        cd ..
        return 1
    fi
    
    cd ..
}

# 健康检查
health_check() {
    print_header "健康检查"
    
    local max_attempts=30
    local attempt=1
    local backend_url="http://localhost:3000/api/v1/health"
    
    print_step "等待服务启动..."
    
    while [ $attempt -le $max_attempts ]; do
        if curl -s "$backend_url" > /dev/null 2>&1; then
            print_info "后端服务健康检查通过 ✓"
            return 0
        fi
        
        echo -n "."
        sleep 2
        attempt=$((attempt + 1))
    done
    
    echo ""
    print_warn "健康检查超时，但服务可能仍在启动中"
    return 1
}

# 显示部署状态
show_deployment_status() {
    print_header "部署状态"
    
    print_step "容器状态:"
    cd docker
    docker-compose ps
    cd ..
    
    echo ""
    print_step "服务访问地址:"
    echo "  - 后端 API:    http://localhost:3000"
    echo "  - H5 前端:     http://localhost:3001"
    echo "  - 管理后台:    http://localhost:3002"
    
    echo ""
    print_step "常用命令:"
    echo "  - 查看日志:    cd docker && docker-compose logs -f"
    echo "  - 停止服务:    cd docker && docker-compose down"
    echo "  - 重启服务:    cd docker && docker-compose restart"
    
    echo ""
    print_info "部署完成！"
}

# 主函数
main() {
    print_header "少年学习动力觉醒测评系统 - 部署脚本"
    
    # 获取脚本所在目录
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    cd "$SCRIPT_DIR/.."
    
    print_info "工作目录: $(pwd)"
    
    # 检查必要的命令
    if ! command -v docker > /dev/null 2>&1; then
        print_error "未检测到 Docker，请先安装 Docker"
        exit 1
    fi
    
    if ! command -v npm > /dev/null 2>&1; then
        print_error "未检测到 npm，请先安装 Node.js"
        exit 1
    fi
    
    # 执行部署步骤
    build_frontend_h5
    build_admin_dashboard
    deploy_with_docker
    health_check
    show_deployment_status
}

# 运行主函数
main
