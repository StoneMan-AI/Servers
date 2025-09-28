# AI Photo Studio 生产环境部署文档

## 概述

本文档详细说明如何在 Ubuntu 20.04/22.04 服务器上部署 AI Photo Studio 生产环境，包括高可用性、安全性和性能优化配置。

## 系统要求

### 硬件要求
- **CPU**: 8 核心以上 (推荐 16 核心)
- **内存**: 16GB 以上 (推荐 32GB)
- **存储**: 200GB 以上 NVMe SSD
- **网络**: 100Mbps 以上带宽
- **负载均衡器**: 建议使用云服务商的负载均衡器

### 软件要求
- **操作系统**: Ubuntu 20.04 LTS 或 22.04 LTS
- **Node.js**: 18.x LTS
- **PostgreSQL**: 14.x 或 15.x
- **Redis**: 6.x 或 7.x
- **Nginx**: 1.18 或更高版本

## 架构设计

### 推荐架构
```
Internet
    ↓
Load Balancer (ALB/CLB)
    ↓
Nginx (Reverse Proxy) × 2
    ↓
Node.js Application × 4
    ↓
PostgreSQL (Master-Slave)
    ↓
Redis Cluster × 3
    ↓
S3 Compatible Storage
```

## 部署步骤

### 1. 系统初始化和安全加固

#### 1.1 更新系统
```bash
sudo apt update && sudo apt upgrade -y
sudo apt autoremove -y
```

#### 1.2 安装基础工具
```bash
sudo apt install -y curl wget git vim htop iotop nethogs \
    unzip software-properties-common ufw fail2ban \
    build-essential python3-pip
```

#### 1.3 配置防火墙
```bash
# 配置 UFW 防火墙
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

#### 1.4 配置 Fail2Ban
```bash
sudo cp /etc/fail2ban/jail.conf /etc/fail2ban/jail.local
sudo vim /etc/fail2ban/jail.local
```

修改配置：
```ini
[DEFAULT]
bantime = 3600
findtime = 600
maxretry = 3

[sshd]
enabled = true
port = ssh
logpath = /var/log/auth.log
maxretry = 3
```

```bash
sudo systemctl enable fail2ban
sudo systemctl start fail2ban
```

#### 1.5 创建应用用户
```bash
sudo adduser --system --group --home /opt/aiphotostudio aiphotostudio
sudo usermod -aG sudo aiphotostudio
```

#### 1.6 配置 SSH 安全
```bash
sudo vim /etc/ssh/sshd_config
```

修改以下配置：
```conf
Port 22
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
ClientAliveInterval 300
ClientAliveCountMax 2
```

```bash
sudo systemctl restart ssh
```

### 2. 安装和配置 Node.js

#### 2.1 安装 Node.js 18 LTS
```bash
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs
```

#### 2.2 安装全局包
```bash
sudo npm install -g pm2@latest
sudo npm install -g npm@latest
```

#### 2.3 配置 PM2
```bash
# 设置 PM2 开机自启
pm2 startup
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u aiphotostudio --hp /opt/aiphotostudio
```

### 3. 安装和配置 PostgreSQL

#### 3.1 安装 PostgreSQL 15
```bash
sudo sh -c 'echo "deb http://apt.postgresql.org/pub/repos/apt $(lsb_release -cs)-pgdg main" > /etc/apt/sources.list.d/pgdg.list'
wget --quiet -O - https://www.postgresql.org/media/keys/ACCC4CF8.asc | sudo apt-key add -
sudo apt update
sudo apt install -y postgresql-15 postgresql-contrib-15
```

#### 3.2 配置 PostgreSQL 性能优化
```bash
sudo vim /etc/postgresql/15/main/postgresql.conf
```

生产环境配置：
```conf
# 连接设置
listen_addresses = '*'
port = 5432
max_connections = 200

# 内存设置 (基于 16GB 内存)
shared_buffers = 4GB
effective_cache_size = 12GB
work_mem = 64MB
maintenance_work_mem = 512MB

# WAL 设置
wal_buffers = 16MB
checkpoint_completion_target = 0.9
wal_level = replica
max_wal_senders = 3
archive_mode = on
archive_command = 'cp %p /var/lib/postgresql/15/archive/%f'

# 查询优化
random_page_cost = 1.1
effective_io_concurrency = 200

# 日志设置
log_destination = 'stderr'
logging_collector = on
log_directory = 'log'
log_filename = 'postgresql-%Y-%m-%d_%H%M%S.log'
log_rotation_age = 1d
log_rotation_size = 100MB
log_min_duration_statement = 1000
log_checkpoints = on
log_connections = on
log_disconnections = on
log_lock_waits = on
```

#### 3.3 配置访问控制
```bash
sudo vim /etc/postgresql/15/main/pg_hba.conf
```

```conf
# 本地连接
local   all             postgres                                peer
local   all             all                                     peer

# IPv4 本地连接
host    all             all             127.0.0.1/32            md5
host    ai_photo_studio aiphotostudio   10.0.0.0/8              md5

# 复制连接
host    replication     replicator      10.0.0.0/8              md5
```

#### 3.4 创建生产数据库
```bash
sudo -u postgres psql

-- 创建数据库和用户
CREATE DATABASE ai_photo_studio;
CREATE USER aiphotostudio WITH PASSWORD 'your_secure_production_password';
GRANT ALL PRIVILEGES ON DATABASE ai_photo_studio TO aiphotostudio;
ALTER USER aiphotostudio CREATEDB;

-- 创建复制用户
CREATE USER replicator WITH REPLICATION ENCRYPTED PASSWORD 'replication_password';

\q
```

#### 3.5 重启 PostgreSQL
```bash
sudo systemctl restart postgresql
sudo systemctl enable postgresql
```

### 4. 安装和配置 Redis

#### 4.1 安装 Redis
```bash
sudo apt install -y redis-server
```

#### 4.2 配置 Redis 生产环境
```bash
sudo vim /etc/redis/redis.conf
```

生产环境配置：
```conf
# 网络配置
bind 127.0.0.1
port 6379
protected-mode yes

# 内存配置
maxmemory 2gb
maxmemory-policy allkeys-lru

# 持久化配置
save 900 1
save 300 10
save 60 10000
rdbcompression yes
rdbchecksum yes
dbfilename dump.rdb
dir /var/lib/redis

# AOF 配置
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
no-appendfsync-on-rewrite no
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb

# 安全配置
requirepass your_redis_password

# 日志配置
loglevel notice
logfile /var/log/redis/redis-server.log

# 性能配置
tcp-keepalive 300
timeout 0
tcp-backlog 511
```

#### 4.3 启动 Redis
```bash
sudo systemctl restart redis-server
sudo systemctl enable redis-server
```

### 5. 安装和配置 Nginx

#### 5.1 安装 Nginx
```bash
sudo apt install -y nginx
```

#### 5.2 配置 Nginx 性能优化
```bash
sudo vim /etc/nginx/nginx.conf
```

```nginx
user www-data;
worker_processes auto;
worker_rlimit_nofile 65535;
pid /run/nginx.pid;

events {
    worker_connections 4096;
    use epoll;
    multi_accept on;
}

http {
    # 基础配置
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    server_tokens off;
    
    # 文件类型
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    
    # 日志格式
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for" '
                    '$request_time $upstream_response_time';
    
    # 访问日志
    access_log /var/log/nginx/access.log main;
    error_log /var/log/nginx/error.log warn;
    
    # Gzip 压缩
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types
        text/plain
        text/css
        text/xml
        text/javascript
        application/json
        application/javascript
        application/xml+rss
        application/atom+xml
        image/svg+xml;
    
    # 缓冲区配置
    client_body_buffer_size 128k;
    client_max_body_size 10m;
    client_header_buffer_size 1k;
    large_client_header_buffers 4 4k;
    
    # 超时配置
    client_body_timeout 12;
    client_header_timeout 12;
    send_timeout 10;
    
    # 上游服务器配置
    upstream app_servers {
        least_conn;
        server 127.0.0.1:3000 max_fails=3 fail_timeout=30s;
        server 127.0.0.1:3001 max_fails=3 fail_timeout=30s;
        server 127.0.0.1:3002 max_fails=3 fail_timeout=30s;
        server 127.0.0.1:3003 max_fails=3 fail_timeout=30s;
        keepalive 32;
    }
    
    # 包含站点配置
    include /etc/nginx/conf.d/*.conf;
    include /etc/nginx/sites-enabled/*;
}
```

#### 5.3 创建应用配置
```bash
sudo vim /etc/nginx/sites-available/ai-photo-studio-prod
```

```nginx
# 限流配置
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=auth:10m rate=5r/s;

# 缓存配置
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=api_cache:10m max_size=1g inactive=60m use_temp_path=off;

server {
    listen 80;
    server_name api.aiphotostudio.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.aiphotostudio.com;
    
    # SSL 配置
    ssl_certificate /etc/letsencrypt/live/api.aiphotostudio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.aiphotostudio.com/privkey.pem;
    ssl_session_timeout 1d;
    ssl_session_cache shared:SSL:50m;
    ssl_session_tickets off;
    
    # 现代 SSL 配置
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    
    # HSTS
    add_header Strict-Transport-Security "max-age=63072000" always;
    
    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Referrer-Policy "strict-origin-when-cross-origin";
    
    # 请求体大小限制
    client_max_body_size 10M;
    
    # 日志配置
    access_log /var/log/nginx/ai-photo-studio-prod.access.log main;
    error_log /var/log/nginx/ai-photo-studio-prod.error.log;
    
    # 健康检查（不记录日志）
    location /health {
        proxy_pass http://app_servers;
        access_log off;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    
    # 认证接口限流
    location /auth {
        limit_req zone=auth burst=10 nodelay;
        proxy_pass http://app_servers;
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
    
    # API 接口限流和缓存
    location /api {
        limit_req zone=api burst=20 nodelay;
        
        # 缓存 GET 请求
        proxy_cache api_cache;
        proxy_cache_valid 200 5m;
        proxy_cache_use_stale error timeout updating http_500 http_502 http_503 http_504;
        proxy_cache_lock on;
        
        proxy_pass http://app_servers;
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
    
    # 其他请求
    location / {
        limit_req zone=api burst=15 nodelay;
        proxy_pass http://app_servers;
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
}
```

#### 5.4 启用配置
```bash
sudo ln -s /etc/nginx/sites-available/ai-photo-studio-prod /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

### 6. 部署应用

#### 6.1 切换到应用用户
```bash
sudo su - aiphotostudio
```

#### 6.2 克隆代码
```bash
cd /opt/aiphotostudio
git clone https://github.com/your-org/ai-photo-studio-server.git app
cd app
```

#### 6.3 安装依赖
```bash
npm ci --production
```

#### 6.4 配置生产环境变量
```bash
cp .env.example .env
vim .env
```

生产环境配置：
```env
# 服务器配置
PORT=3000
NODE_ENV=production

# 数据库配置
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ai_photo_studio
DB_USER=aiphotostudio
DB_PASSWORD=your_secure_production_password

# JWT 配置
JWT_SECRET=your_super_secure_jwt_secret_key_min_32_chars
JWT_EXPIRES_IN=7d

# Google OAuth 配置
GOOGLE_CLIENT_ID=your_production_google_client_id
GOOGLE_CLIENT_SECRET=your_production_google_client_secret
GOOGLE_CALLBACK_URL=https://api.aiphotostudio.com/auth/google/callback

# Stripe 配置
STRIPE_SECRET_KEY=sk_live_your_stripe_live_key
STRIPE_WEBHOOK_SECRET=whsec_your_live_webhook_secret
STRIPE_PUBLISHABLE_KEY=pk_live_your_stripe_live_publishable_key

# AWS S3 配置
AWS_ACCESS_KEY_ID=your_production_aws_access_key
AWS_SECRET_ACCESS_KEY=your_production_aws_secret_key
AWS_REGION=us-east-1
S3_BUCKET_NAME=ai-photo-studio-production

# Redis 配置
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password

# 应用配置
FRONTEND_URL=https://aiphotostudio.com
API_BASE_URL=https://api.aiphotostudio.com

# 文件上传配置
MAX_FILE_SIZE=10485760
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/webp

# 日志配置
LOG_LEVEL=info
LOG_FILE=logs/app.log

# 邮件配置
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
FROM_EMAIL=noreply@aiphotostudio.com
```

#### 6.5 创建必要目录
```bash
mkdir -p logs
mkdir -p uploads
chmod 755 logs uploads
```

#### 6.6 初始化数据库
```bash
npm run migrate
npm run seed
```

### 7. 配置 PM2 集群

#### 7.1 创建 PM2 生产配置
```bash
vim ecosystem.config.js
```

```javascript
module.exports = {
  apps: [{
    name: 'ai-photo-studio-prod',
    script: 'src/app.js',
    instances: 4, // 根据 CPU 核心数调整
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: 'logs/pm2-error.log',
    out_file: 'logs/pm2-out.log',
    log_file: 'logs/pm2.log',
    time: true,
    max_memory_restart: '2G',
    node_args: '--max-old-space-size=2048',
    kill_timeout: 5000,
    listen_timeout: 10000,
    
    // 健康检查
    health_check_grace_period: 10000,
    
    // 自动重启配置
    max_restarts: 10,
    min_uptime: '10s',
    
    // 监控配置
    pmx: true,
    
    // 日志轮转
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    merge_logs: true,
    
    // 集群配置
    increment_var: 'PORT',
    
    // 环境变量
    env_file: '.env'
  }]
};
```

#### 7.2 启动应用集群
```bash
pm2 start ecosystem.config.js --env production
pm2 save
```

#### 7.3 配置 PM2 监控
```bash
# 安装 PM2 Plus (可选)
pm2 install pm2-server-monit
```

### 8. 配置 SSL 证书

#### 8.1 安装 Certbot
```bash
sudo apt install -y certbot python3-certbot-nginx
```

#### 8.2 获取 SSL 证书
```bash
sudo certbot --nginx -d api.aiphotostudio.com
```

#### 8.3 配置自动续期
```bash
sudo crontab -e
```

添加：
```cron
0 12 * * * /usr/bin/certbot renew --quiet --nginx
```

### 9. 配置监控和日志

#### 9.1 安装监控工具
```bash
# 安装 Node Exporter (Prometheus)
wget https://github.com/prometheus/node_exporter/releases/download/v1.6.1/node_exporter-1.6.1.linux-amd64.tar.gz
tar xvfz node_exporter-1.6.1.linux-amd64.tar.gz
sudo cp node_exporter-1.6.1.linux-amd64/node_exporter /usr/local/bin/
sudo useradd --no-create-home --shell /bin/false node_exporter
sudo chown node_exporter:node_exporter /usr/local/bin/node_exporter
```

#### 9.2 创建 Node Exporter 服务
```bash
sudo vim /etc/systemd/system/node_exporter.service
```

```ini
[Unit]
Description=Node Exporter
Wants=network-online.target
After=network-online.target

[Service]
User=node_exporter
Group=node_exporter
Type=simple
ExecStart=/usr/local/bin/node_exporter

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl start node_exporter
sudo systemctl enable node_exporter
```

#### 9.3 配置日志轮转
```bash
sudo vim /etc/logrotate.d/ai-photo-studio-prod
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
        pm2 reload ai-photo-studio-prod
    endscript
}

/var/log/nginx/ai-photo-studio-prod.*.log {
    daily
    missingok
    rotate 30
    compress
    delaycompress
    notifempty
    create 644 www-data adm
    postrotate
        nginx -s reload
    endscript
}
```

#### 9.4 配置系统监控脚本
```bash
vim /opt/aiphotostudio/monitor-prod.sh
```

```bash
#!/bin/bash
# 生产环境监控脚本

LOG_FILE="/opt/aiphotostudio/monitor.log"
DATE=$(date '+%Y-%m-%d %H:%M:%S')

echo "[$DATE] === Production System Monitor ===" >> $LOG_FILE

# 检查系统资源
CPU_USAGE=$(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)
MEM_USAGE=$(free | grep Mem | awk '{printf("%.2f", $3/$2 * 100.0)}')
DISK_USAGE=$(df -h / | awk 'NR==2{print $5}' | cut -d'%' -f1)

echo "[$DATE] CPU Usage: ${CPU_USAGE}%" >> $LOG_FILE
echo "[$DATE] Memory Usage: ${MEM_USAGE}%" >> $LOG_FILE
echo "[$DATE] Disk Usage: ${DISK_USAGE}%" >> $LOG_FILE

# 检查服务状态
SERVICES=("postgresql" "redis-server" "nginx")
for service in "${SERVICES[@]}"; do
    if systemctl is-active --quiet $service; then
        echo "[$DATE] $service: OK" >> $LOG_FILE
    else
        echo "[$DATE] $service: FAILED" >> $LOG_FILE
        # 发送告警 (可以集成钉钉、邮件等)
    fi
done

# 检查 PM2 应用状态
PM2_STATUS=$(pm2 jlist | jq -r '.[0].pm2_env.status')
echo "[$DATE] PM2 App Status: $PM2_STATUS" >> $LOG_FILE

# 检查数据库连接
DB_CHECK=$(PGPASSWORD=$DB_PASSWORD psql -h localhost -U aiphotostudio -d ai_photo_studio -c "SELECT 1;" 2>/dev/null)
if [ $? -eq 0 ]; then
    echo "[$DATE] Database: OK" >> $LOG_FILE
else
    echo "[$DATE] Database: FAILED" >> $LOG_FILE
fi

# 检查 Redis 连接
REDIS_CHECK=$(redis-cli -a $REDIS_PASSWORD ping 2>/dev/null)
if [ "$REDIS_CHECK" = "PONG" ]; then
    echo "[$DATE] Redis: OK" >> $LOG_FILE
else
    echo "[$DATE] Redis: FAILED" >> $LOG_FILE
fi

echo "[$DATE] === Monitor Complete ===" >> $LOG_FILE
```

```bash
chmod +x /opt/aiphotostudio/monitor-prod.sh

# 添加到 crontab
crontab -e
# 添加：*/5 * * * * /opt/aiphotostudio/monitor-prod.sh
```

### 10. 配置备份策略

#### 10.1 数据库备份脚本
```bash
sudo vim /opt/backups/backup-db.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/opt/backups/database"
DATE=$(date +%Y%m%d_%H%M%S)
DB_NAME="ai_photo_studio"
DB_USER="aiphotostudio"

mkdir -p $BACKUP_DIR

# 创建备份
PGPASSWORD=$DB_PASSWORD pg_dump -h localhost -U $DB_USER $DB_NAME | gzip > $BACKUP_DIR/ai_photo_studio_$DATE.sql.gz

# 删除 7 天前的备份
find $BACKUP_DIR -name "*.sql.gz" -mtime +7 -delete

# 上传到 S3 (可选)
# aws s3 cp $BACKUP_DIR/ai_photo_studio_$DATE.sql.gz s3://your-backup-bucket/database/
```

#### 10.2 配置定时备份
```bash
sudo crontab -e
```

添加：
```cron
# 每天凌晨 2 点备份数据库
0 2 * * * /opt/backups/backup-db.sh

# 每周日凌晨 3 点备份应用文件
0 3 * * 0 tar -czf /opt/backups/app_$(date +\%Y\%m\%d).tar.gz /opt/aiphotostudio/app --exclude=node_modules --exclude=logs
```

### 11. 性能优化

#### 11.1 系统内核参数优化
```bash
sudo vim /etc/sysctl.conf
```

添加：
```conf
# 网络优化
net.core.somaxconn = 65535
net.core.netdev_max_backlog = 5000
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.tcp_fin_timeout = 30
net.ipv4.tcp_keepalive_time = 1200
net.ipv4.tcp_max_tw_buckets = 5000

# 文件描述符限制
fs.file-max = 2097152

# 虚拟内存
vm.swappiness = 10
vm.dirty_ratio = 15
vm.dirty_background_ratio = 5
```

```bash
sudo sysctl -p
```

#### 11.2 用户限制优化
```bash
sudo vim /etc/security/limits.conf
```

添加：
```conf
aiphotostudio soft nofile 65535
aiphotostudio hard nofile 65535
aiphotostudio soft nproc 32768
aiphotostudio hard nproc 32768
```

### 12. 安全加固

#### 12.1 配置应用安全
```bash
# 设置文件权限
sudo chown -R aiphotostudio:aiphotostudio /opt/aiphotostudio
sudo chmod -R 750 /opt/aiphotostudio
sudo chmod 600 /opt/aiphotostudio/app/.env
```

#### 12.2 配置网络安全
```bash
# 配置 iptables 规则 (如果不使用云服务商防火墙)
sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT
sudo iptables -A INPUT -i lo -j ACCEPT
sudo iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
sudo iptables -P INPUT DROP
sudo iptables -P FORWARD DROP
sudo iptables -P OUTPUT ACCEPT

# 保存规则
sudo iptables-save > /etc/iptables/rules.v4
```

### 13. 部署验证

#### 13.1 健康检查
```bash
# 检查所有服务状态
sudo systemctl status postgresql redis-server nginx

# 检查 PM2 应用
pm2 status
pm2 monit

# 检查端口监听
sudo netstat -tlnp | grep -E ':(80|443|3000|5432|6379)'
```

#### 13.2 API 测试
```bash
# 健康检查
curl -k https://api.aiphotostudio.com/health

# 测试注册
curl -X POST https://api.aiphotostudio.com/auth/signup \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "test123456",
    "firstName": "Test",
    "lastName": "User"
  }'
```

#### 13.3 性能测试
```bash
# 安装 Apache Bench
sudo apt install -y apache2-utils

# 并发测试
ab -n 1000 -c 10 https://api.aiphotostudio.com/health
```

## 运维操作手册

### 日常监控
```bash
# 查看系统资源
htop
iotop
nethogs

# 查看应用状态
pm2 monit
pm2 logs ai-photo-studio-prod --lines 100

# 查看数据库状态
sudo -u postgres psql -c "SELECT * FROM pg_stat_activity;"

# 查看 Redis 状态
redis-cli -a $REDIS_PASSWORD info
```

### 应用更新
```bash
# 1. 备份当前版本
cd /opt/aiphotostudio
cp -r app app_backup_$(date +%Y%m%d)

# 2. 拉取新代码
cd app
git pull origin main

# 3. 安装新依赖
npm ci --production

# 4. 运行数据库迁移
npm run migrate

# 5. 重启应用 (零停机)
pm2 reload ai-photo-studio-prod
```

### 故障排查
```bash
# 查看应用日志
tail -f /opt/aiphotostudio/app/logs/app.log

# 查看 PM2 日志
pm2 logs ai-photo-studio-prod --lines 200

# 查看 Nginx 日志
sudo tail -f /var/log/nginx/ai-photo-studio-prod.error.log

# 查看系统日志
sudo journalctl -u nginx -f
sudo journalctl -u postgresql -f
```

### 扩容操作
```bash
# 增加 PM2 实例
pm2 scale ai-photo-studio-prod +2

# 减少 PM2 实例
pm2 scale ai-photo-studio-prod 2
```

## 灾难恢复

### 数据库恢复
```bash
# 从备份恢复
gunzip < /opt/backups/database/ai_photo_studio_20240101_020000.sql.gz | \
PGPASSWORD=$DB_PASSWORD psql -h localhost -U aiphotostudio ai_photo_studio
```

### 应用恢复
```bash
# 回滚到备份版本
cd /opt/aiphotostudio
rm -rf app
mv app_backup_20240101 app
cd app
pm2 restart ai-photo-studio-prod
```

## 联系信息

- **运维支持**: ops@aiphotostudio.com
- **技术支持**: tech@aiphotostudio.com
- **紧急联系**: +86-xxx-xxxx-xxxx