# 少年学习动力觉醒测评系统 - 部署手册

## 目录
1. [环境要求](#环境要求)
2. [快速部署（Docker Compose）](#快速部署docker-compose)
3. [手动部署](#手动部署)
4. [生产环境配置](#生产环境配置)
5. [Nginx 配置](#nginx-配置)
6. [SSL/TLS 配置](#ssltls-配置)
7. [运维指南](#运维指南)
8. [故障排除](#故障排除)

---

## 环境要求

### 最低配置
| 组件 | CPU | 内存 | 磁盘 |
|------|-----|------|------|
| MySQL 8.1 | 1核 | 1GB | 10GB |
| Backend (Node.js) | 1核 | 512MB | 1GB |
| Frontend (静态) | - | - | 500MB |
| Nginx | 1核 | 256MB | - |

### 推荐配置
| 组件 | CPU | 内存 | 磁盘 |
|------|-----|------|------|
| MySQL 8.1 | 2核 | 4GB | 50GB |
| Backend (Node.js) | 2核 | 1GB | 1GB |
| Frontend (静态) | - | - | 1GB |
| Nginx | 2核 | 512MB | - |

### 软件依赖
- Docker >= 20.10
- Docker Compose >= 2.0
- Node.js >= 18.0 (本地开发)
- MySQL 8.1 (或使用Docker)

---

## 快速部署（Docker Compose）

### 1. 克隆项目
```bash
cd /path/to/project
```

### 2. 配置环境变量
创建 `.env` 文件：
```bash
MYSQL_ROOT_PASSWORD=your_secure_root_password
MYSQL_DATABASE=youth_motivation
MYSQL_USER=app_user
MYSQL_PASSWORD=your_secure_password
JWT_SECRET=your_very_secure_jwt_secret_key_at_least_32_chars
CORS_ORIGIN=https://your-domain.com
```

### 3. 构建并启动所有服务
```bash
cd docker
docker-compose up -d --build
```

### 4. 验证服务状态
```bash
docker-compose ps
```

预期输出：
```
NAME                      STATUS
youth-motivation-mysql   Up (healthy)
youth-motivation-backend Up (healthy)
youth-motivation-frontend-h5   Up
youth-motivation-admin        Up
youth-motivation-nginx        Up
```

### 5. 访问应用
- H5前端：http://localhost (或 http://你的服务器IP)
- 管理后台：http://localhost/admin
- API健康检查：http://localhost/api/health

---

## 手动部署

### 1. 数据库部署

#### 使用Docker安装MySQL
```bash
docker run -d \
  --name mysql \
  -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=your_password \
  -e MYSQL_DATABASE=youth_motivation \
  -v mysql_data:/var/lib/mysql \
  mysql:8.1
```

#### 初始化数据库
```bash
docker exec -i mysql mysql -uroot -p$MYSQL_ROOT_PASSWORD --default-character-set=utf8mb4 < database/schema.sql
docker exec -i mysql mysql -uroot -p$MYSQL_ROOT_PASSWORD --default-character-set=utf8mb4 youth_motivation < database/seeds/seed.sql

# Run migrations (in order)
docker exec -i mysql mysql -uroot -p$MYSQL_ROOT_PASSWORD --default-character-set=utf8mb4 youth_motivation < database/migrations/001_cleanup_duplicate_indexes.sql
docker exec -i mysql mysql -uroot -p$MYSQL_ROOT_PASSWORD --default-character-set=utf8mb4 youth_motivation < database/migrations/003_add_login_attempts.sql
```

### 2. 后端部署

#### 安装依赖
```bash
cd backend
npm install
```

#### 配置环境变量
创建 `.env` 文件：
```bash
NODE_ENV=production
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=app_user
DB_PASSWORD=your_password
DB_NAME=youth_motivation
JWT_SECRET=your_very_secure_jwt_secret_key
CORS_ORIGIN=https://your-domain.com
```

#### 构建
```bash
npm run build  # 如果有构建脚本
```

#### 启动
```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

### 3. 前端H5部署

#### 安装依赖
```bash
cd frontend-h5
npm install
```

#### 构建
```bash
VITE_API_BASE=/api/v1 npm run build
```

#### 部署静态文件
将 `dist/` 目录下的文件复制到 Nginx 的网站根目录。

### 4. 管理后台部署

#### 安装依赖
```bash
cd admin-dashboard
npm install
```

#### 构建
```bash
VITE_API_BASE=/api/v1 npm run build
```

#### 部署
将构建文件部署到对应的子目录（如 `/admin`）。

### 5. Git Hooks 配置

项目使用 Git Hooks 强制提交门禁，确保代码提交前通过 ESLint 检查和单元测试。

#### 安装 Hooks
```bash
# Install git hooks
cp scripts/git-hooks/pre-commit .git/hooks/pre-commit && chmod +x .git/hooks/pre-commit
cp scripts/git-hooks/pre-push .git/hooks/pre-push && chmod +x .git/hooks/pre-push
```

#### Hooks 说明

| Hook | 触发时机 | 作用 |
|------|----------|------|
| **pre-commit** | `git commit` | 对有 staged 更改的项目运行 lint + 单元测试 |
| **pre-push** | `git push` | 对所有 3 个项目运行完整的单元测试套件 |

pre-commit 只检查本次提交中涉及变更的项目（backend / frontend-h5 / admin-dashboard），执行速度快。pre-push 进行全量回归测试，确保没有引入其他项目的破坏性变更。

---

## 生产环境配置

### 环境变量参考

```bash
# 数据库
MYSQL_HOST=your-mysql-host
MYSQL_PORT=3306
MYSQL_DATABASE=youth_motivation
MYSQL_USER=production_user
MYSQL_PASSWORD=very_secure_password

# JWT
JWT_SECRET=generate_a_very_long_random_string_at_least_32_characters

# 跨域
CORS_ORIGIN=https://your-production-domain.com

# 限流
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=60

# 测评限制
ASSESSMENT_DAILY_LIMIT=100
TEMP_ID_LIMIT=10
IP_DAILY_LIMIT=50
```

### 数据库优化

```sql
-- 在 MySQL 中执行
ALTER DATABASE youth_motivation CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- schema.sql 已包含所有必要索引，无需额外创建
-- 如需清理重复索引，参考 database/migrations/001_cleanup_duplicate_indexes.sql

-- 执行迁移脚本（按编号顺序）
-- 001: 清理重复索引
-- 003: 添加管理员登录安全字段（login_attempts, locked_until）
```

---

## Nginx 配置

### 完整配置示例

```nginx
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
    use epoll;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    access_log /var/log/nginx/access.log main;

    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/javascript application/json application/javascript;

    upstream backend {
        server 127.0.0.1:3000;
        keepalive 32;
    }

    server {
        listen 80;
        server_name your-domain.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name your-domain.com;

        ssl_certificate /etc/nginx/ssl/fullchain.pem;
        ssl_certificate_key /etc/nginx/ssl/privkey.pem;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;

        root /usr/share/nginx/html;
        index index.html;

        # H5 前端
        location / {
            try_files $uri $uri/ /index.html;
        }

        # API 代理
        location /api/ {
            proxy_pass http://backend;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_set_header Connection "";

            proxy_connect_timeout 60s;
            proxy_send_timeout 60s;
            proxy_read_timeout 60s;
        }

        # 管理后台
        location /admin/ {
            alias /usr/share/nginx/html/admin/;
            try_files $uri $uri/ /admin/index.html;
        }

        # 静态资源缓存
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }
}
```

---

## SSL/TLS 配置

### 使用 Let's Encrypt (Certbot)

```bash
# 安装 Certbot
apt-get update
apt-get install certbot python3-certbot-nginx

# 获取证书
certbot --nginx -d your-domain.com

# 自动续期测试
certbot renew --dry-run
```

### 设置自动续期
```bash
# 编辑 crontab
crontab -e

# 添加以下行（每天凌晨检查续期）
0 0 * * * certbot renew --quiet
```

---

## 运维指南

### 日志管理

```bash
# 查看 Nginx 日志
docker logs -f youth-motivation-nginx

# 查看后端日志
docker logs -f youth-motivation-backend

# 查看数据库日志
docker logs -f youth-motivation-mysql
```

### 备份策略

#### 数据库备份
```bash
# 完整备份
docker exec mysql mysqldump -uroot -p$MYSQL_ROOT_PASSWORD --default-character-set=utf8mb4 youth_motivation > backup_$(date +%Y%m%d).sql

# 定时备份 (crontab)
0 2 * * * docker exec mysql mysqldump -uroot -p$MYSQL_ROOT_PASSWORD --default-character-set=utf8mb4 youth_motivation > /backup/backup_$(date +\%Y\%m\%d).sql
```

### 监控建议

1. **进程监控**：使用 PM2 或 Docker Compose healthcheck
2. **日志监控**：使用 ELK Stack 或云服务日志监控
3. **性能监控**：使用 New Relic、Datadog 或开源方案 (Grafana + Prometheus)
4. **告警设置**：
   - 服务宕机告警
   - 磁盘空间不足告警 (>80%)
   - 内存使用率过高告警 (>90%)
   - API 错误率异常告警

### 扩展策略

#### 水平扩展后端
```bash
# 在 docker-compose.yml 中添加更多后端实例
# 然后更新 Nginx upstream 配置
```

#### 使用负载均衡
```nginx
upstream backend {
    least_conn;
    server 127.0.0.1:3000;
    server 127.0.0.1:3001;
    server 127.0.0.1:3002;
    keepalive 32;
}
```

---

## 故障排除

### 常见问题

#### 1. 数据库连接失败
```bash
# 检查 MySQL 状态
docker logs youth-motivation-mysql

# 检查连接
docker exec -it youth-motivation-mysql mysql -uroot -p --default-character-set=utf8mb4

# 重启 MySQL
docker-compose restart mysql
```

#### 2. API 返回 502 Bad Gateway
```bash
# 检查后端状态
docker logs youth-motivation-backend

# 检查后端是否正常运行
docker exec youth-motivation-backend curl http://localhost:3000/health

# 重启后端
docker-compose restart backend
```

#### 3. CORS 错误
- 确认 `CORS_ORIGIN` 环境变量设置正确
- 检查 Nginx 配置中的 `proxy_set_header` 是否正确传递

#### 4. 授权码验证失败
```bash
# 检查数据库中授权码是否存在
docker exec -it mysql mysql -uroot -p youth_motivation --default-character-set=utf8mb4 -e "SELECT * FROM auth_codes LIMIT 10;"

# 检查授权码格式是否匹配
# E码只能解锁儿童版，T码只能解锁青少年版，P码只能解锁家长版，C码可解锁任意单版本
```

#### 5. 微信中无法打开
- 确认已配置 HTTPS
- 检查微信公众平台的JS安全域名配置
- 确认二维码链接可以正常访问

#### 6. "Too many keys specified" 错误
- MySQL 每个表最多 64 个索引
- 如果 Sequelize sync 时出现此错误，说明数据库中存在重复索引
- 执行清理脚本：
```bash
mysql -u root -p youth_motivation < database/migrations/001_cleanup_duplicate_indexes.sql
```

### 安全检查清单

- [ ] 修改所有默认密码
- [ ] 使用强 JWT Secret (至少32字符随机字符串)
- [ ] 配置 HTTPS (SSL/TLS)
- [ ] 关闭不必要的端口
- [ ] 配置防火墙规则
- [ ] 启用日志审计
- [ ] 定期更新依赖包
- [ ] 配置自动备份
- [ ] 设置监控告警

---

## 快速命令参考

```bash
# 启动所有服务
cd docker && docker-compose up -d

# 停止所有服务
cd docker && docker-compose down

# 查看服务状态
cd docker && docker-compose ps

# 查看日志
cd docker && docker-compose logs -f

# 重启特定服务
docker-compose restart backend

# 重新构建并启动
docker-compose up -d --build

# 进入后端容器
docker exec -it youth-motivation-backend sh

# 进入数据库
docker exec -it youth-motivation-mysql mysql -uroot -p youth_motivation --default-character-set=utf8mb4

# 清理未使用的资源
docker system prune -f

# 完全清理（包括数据卷）
docker-compose down -v
```

---

## 技术支持

如遇问题，请检查：
1. Docker 日志: `docker logs <container_name>`
2. Nginx 日志: `/var/log/nginx/`
3. 后端控制台输出
4. 浏览器开发者工具 (Network/Console)

---

*文档版本: v1.0*
*最后更新: 2026-04-18*
