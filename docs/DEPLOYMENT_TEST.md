# AI Photo Studio 测试环境部署文档

## 概述

本文档详细说明如何在 Ubuntu 20.04/22.04 服务器上部署 AI Photo Studio 测试环境。

## 系统要求

### 硬件要求
- **CPU**: 2 核心以上
- **内存**: 4GB 以上
- **存储**: 50GB 以上 SSD
- **网络**: 10Mbps 以上带宽

### 软件要求
- **操作系统**: Ubuntu 20.04 LTS 或 22.04 LTS
- **Node.js**: 18.x 或更高版本
- **PostgreSQL**: 14.x 或更高版本
- **Redis**: 6.x 或更高版本
- **Nginx**: 1.18 或更高版本

## 部署步骤

### 1. 系统初始化

#### 1.1 更新系统包
```bash
sudo apt update && sudo apt upgrade -y
```

#### 1.2 安装基础工具
```bash
sudo apt install -y curl wget git vim htop unzip software-properties-common
```

#### 1.3 创建应用用户
```bash
sudo adduser --system --group --home /opt/aiphotostudio aiphotostudio
sudo usermod -aG sudo aiphotostudio
```

### 2. 安装 Node.js

#### 2.1 安装 Node.js 18.x
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

#### 2.2 验证安装
```bash
node --version  # 应该显示 v18.x.x
npm --version   # 应该显示 9.x.x 或更高
```

#### 2.3 安装 PM2 进程管理器
```bash
sudo npm install -g pm2
```

### 3. 安装 PostgreSQL

#### 3.1 安装 PostgreSQL
```bash
sudo apt install -y postgresql postgresql-contrib
```

#### 3.2 启动并设置开机自启
```bash
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

#### 3.3 创建数据库和用户
```bash
sudo -u postgres psql

-- 在 PostgreSQL 命令行中执行
CREATE DATABASE ai_photo_studio_test;
CREATE USER aiphotostudio WITH PASSWORD 'test_password_123';
GRANT ALL PRIVILEGES ON DATABASE ai_photo_studio_test TO aiphotostudio;
ALTER USER aiphotostudio CREATEDB;
\q
```

#### 3.4 配置 PostgreSQL
```bash
sudo vim /etc/postgresql/14/main/postgresql.conf
```

修改以下配置：
```conf
listen_addresses = 'localhost'
port = 5432
max_connections = 100
shared_buffers = 256MB
```

```bash
sudo vim /etc/postgresql/14/main/pg_hba.conf
```

添加以下行：
```conf
local   ai_photo_studio_test    aiphotostudio                   md5
host    ai_photo_studio_test    aiphotostudio   127.0.0.1/32    md5
```

重启 PostgreSQL：
```bash
sudo systemctl restart postgresql
```

### 4. 安装 Redis

#### 4.1 安装 Redis
```bash
sudo apt install -y redis-server
```

#### 4.2 配置 Redis
```bash
sudo vim /etc/redis/redis.conf
```

修改以下配置：
```conf
bind 127.0.0.1
port 6379
maxmemory 512mb
maxmemory-policy allkeys-lru
```

#### 4.3 启动并设置开机自启
```bash
sudo systemctl start redis-server
sudo systemctl enable redis-server
```

#### 4.4 验证 Redis
```bash
redis-cli ping  # 应该返回 PONG
```

### 5. 安装 Nginx

#### 5.1 安装 Nginx
```bash
sudo apt install -y nginx
```

#### 5.2 启动并设置开机自启
```bash
sudo systemctl start nginx
sudo systemctl enable nginx
```

#### 5.3 配置防火墙
```bash
sudo ufw allow 'Nginx Full'
sudo ufw allow ssh
sudo ufw --force enable
```

### 6. 部署应用

#### 6.1 切换到应用用户
```bash
sudo su - aiphotostudio
```

#### 6.2 克隆代码仓库
```bash
cd /opt/aiphotostudio
git clone https://github.com/your-org/ai-photo-studio-server.git app
cd app
```

#### 6.3 安装依赖
```bash
npm install --production
```

#### 6.4 配置环境变量
```bash
cp .env.example .env
vim .env
```

测试环境配置示例：
```env
# 服务器配置
PORT=3000
NODE_ENV=development

# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ai_photo_studio_test
DB_USER=aiphotostudio
DB_PASSWORD=test_password_123

# JWT 配置
JWT_SECRET=test_jwt_secret_key_change_in_production
JWT_EXPIRES_IN=7d

# Google OAuth 配置（测试环境）
GOOGLE_CLIENT_ID=your_test_google_client_id
GOOGLE_CLIENT_SECRET=your_test_google_client_secret
GOOGLE_CALLBACK_URL=https://api-test.aiphotostudio.com/auth/google/callback

# Stripe 配置（测试环境）
STRIPE_SECRET_KEY=sk_test_your_stripe_test_key
STRIPE_WEBHOOK_SECRET=whsec_your_test_webhook_secret
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_test_publishable_key

# AWS S3 配置（测试环境）
AWS_ACCESS_KEY_ID=your_test_aws_access_key
AWS_SECRET_ACCESS_KEY=your_test_aws_secret_key
AWS_REGION=us-east-1
S3_BUCKET_NAME=ai-photo-studio-test-uploads

# Redis 配置
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# 应用配置
FRONTEND_URL=https://test.aiphotostudio.com
API_BASE_URL=https://api-test.aiphotostudio.com

# 文件上传配置
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/webp

# 日志配置
LOG_LEVEL=debug
LOG_FILE=logs/app.log
```

#### 6.5 创建日志目录
```bash
mkdir -p logs
```

#### 6.6 初始化数据库
```bash
npm run migrate
npm run seed
```

#### 6.7 测试应用启动
```bash
npm run dev
```

如果看到 "Server is running on port 3000" 说明应用启动成功。按 Ctrl+C 停止。

### 7. 配置 PM2

#### 7.1 创建 PM2 配置文件
```bash
vim ecosystem.config.js
```

```javascript
module.exports = {
  apps: [{
    name: 'ai-photo-studio-test',
    script: 'src/app.js',
    instances: 1,
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'development',
      PORT: 3000
    },
    error_file: 'logs/pm2-error.log',
    out_file: 'logs/pm2-out.log',
    log_file: 'logs/pm2.log',
    time: true,
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024'
  }]
};
```

#### 7.2 启动应用
```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

按照提示执行 startup 命令（需要 sudo 权限）。

#### 7.3 验证应用状态
```bash
pm2 status
pm2 logs ai-photo-studio-test
```

### 8. 配置 Nginx 反向代理

#### 8.1 创建 Nginx 配置文件
```bash
sudo vim /etc/nginx/sites-available/ai-photo-studio-test
```

```nginx
server {
    listen 80;
    server_name api-test.aiphotostudio.com;

    # 请求体大小限制
    client_max_body_size 10M;

    # 日志配置
    access_log /var/log/nginx/ai-photo-studio-test.access.log;
    error_log /var/log/nginx/ai-photo-studio-test.error.log;

    # 反向代理到 Node.js 应用
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # 健康检查
    location /health {
        proxy_pass http://127.0.0.1:3000/health;
        access_log off;
    }
}
```

#### 8.2 启用站点配置
```bash
sudo ln -s /etc/nginx/sites-available/ai-photo-studio-test /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 9. 配置 SSL 证书（Let's Encrypt）

#### 9.1 安装 Certbot
```bash
sudo apt install -y certbot python3-certbot-nginx
```

#### 9.2 获取 SSL 证书
```bash
sudo certbot --nginx -d api-test.aiphotostudio.com
```

#### 9.3 设置自动续期
```bash
sudo crontab -e
```

添加以下行：
```cron
0 12 * * * /usr/bin/certbot renew --quiet
```

### 10. 配置监控和日志

#### 10.1 安装日志轮转
```bash
sudo vim /etc/logrotate.d/ai-photo-studio-test
```

```conf
/opt/aiphotostudio/app/logs/*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 aiphotostudio aiphotostudio
    postrotate
        pm2 reload ai-photo-studio-test
    endscript
}
```

#### 10.2 配置系统监控
```bash
# 安装 htop 和 iotop
sudo apt install -y htop iotop

# 创建监控脚本
sudo vim /opt/aiphotostudio/monitor.sh
```

```bash
#!/bin/bash
# 系统监控脚本

echo "=== System Status $(date) ==="
echo "CPU Usage:"
top -bn1 | grep "Cpu(s)" | awk '{print $2 $3 $4 $5 $6 $7 $8}'

echo "Memory Usage:"
free -h

echo "Disk Usage:"
df -h

echo "PM2 Status:"
pm2 status

echo "Application Logs (last 10 lines):"
tail -n 10 /opt/aiphotostudio/app/logs/app.log

echo "================================"
```

```bash
chmod +x /opt/aiphotostudio/monitor.sh
```

### 11. 验证部署

#### 11.1 检查服务状态
```bash
# 检查 PostgreSQL
sudo systemctl status postgresql

# 检查 Redis
sudo systemctl status redis-server

# 检查 Nginx
sudo systemctl status nginx

# 检查应用
pm2 status
```

#### 11.2 测试 API 接口
```bash
# 健康检查
curl https://api-test.aiphotostudio.com/health

# 测试注册接口
curl -X POST https://api-test.aiphotostudio.com/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "test123456",
    "firstName": "Test",
    "lastName": "User"
  }'
```

#### 11.3 检查日志
```bash
# 应用日志
tail -f /opt/aiphotostudio/app/logs/app.log

# PM2 日志
pm2 logs ai-photo-studio-test

# Nginx 日志
sudo tail -f /var/log/nginx/ai-photo-studio-test.access.log
```

## 常见问题排查

### 1. 数据库连接失败
```bash
# 检查 PostgreSQL 状态
sudo systemctl status postgresql

# 检查数据库连接
sudo -u postgres psql -c "SELECT version();"

# 测试应用数据库连接
psql -h localhost -U aiphotostudio -d ai_photo_studio_test -c "SELECT 1;"
```

### 2. Redis 连接失败
```bash
# 检查 Redis 状态
sudo systemctl status redis-server

# 测试 Redis 连接
redis-cli ping
```

### 3. 应用启动失败
```bash
# 查看 PM2 日志
pm2 logs ai-photo-studio-test --lines 50

# 检查环境变量
pm2 env ai-photo-studio-test

# 手动启动测试
cd /opt/aiphotostudio/app
npm run dev
```

### 4. Nginx 配置问题
```bash
# 测试 Nginx 配置
sudo nginx -t

# 查看 Nginx 错误日志
sudo tail -f /var/log/nginx/error.log

# 重新加载配置
sudo systemctl reload nginx
```

### 5. SSL 证书问题
```bash
# 检查证书状态
sudo certbot certificates

# 手动续期
sudo certbot renew --dry-run
```

## 维护操作

### 日常维护
```bash
# 查看系统资源使用
htop

# 查看应用状态
pm2 monit

# 查看日志
pm2 logs ai-photo-studio-test --lines 100

# 重启应用
pm2 restart ai-photo-studio-test

# 查看数据库大小
sudo -u postgres psql -c "SELECT pg_size_pretty(pg_database_size('ai_photo_studio_test'));"
```

### 更新部署
```bash
# 切换到应用目录
cd /opt/aiphotostudio/app

# 拉取最新代码
git pull origin main

# 安装新依赖
npm install --production

# 运行数据库迁移
npm run migrate

# 重启应用
pm2 restart ai-photo-studio-test
```

### 备份数据库
```bash
# 创建备份目录
sudo mkdir -p /opt/backups

# 备份数据库
sudo -u postgres pg_dump ai_photo_studio_test > /opt/backups/ai_photo_studio_test_$(date +%Y%m%d_%H%M%S).sql

# 设置定时备份
sudo crontab -e
# 添加：0 2 * * * /usr/bin/pg_dump ai_photo_studio_test > /opt/backups/ai_photo_studio_test_$(date +\%Y\%m\%d_\%H\%M\%S).sql
```

## 安全建议

1. **定期更新系统包**
2. **使用强密码**
3. **配置防火墙规则**
4. **定期备份数据**
5. **监控系统日志**
6. **限制 SSH 访问**
7. **使用 SSL 证书**

## 联系支持

如有部署问题，请联系：
- 运维支持：ops@aiphotostudio.com
- 技术支持：tech@aiphotostudio.com