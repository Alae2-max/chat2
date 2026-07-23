# 🇲🇦 YouClone — Production Deployment Guide

> دليل تشغيل المشروع في بيئة الإنتاج على سيرفر Contabo/Hetzner

---

## 🖥️ Server Setup

### 1. شراء سيرفر (Contabo VPS S — ~$6/شهر)
- 8 vCPU, 24 GB RAM, 200 GB NVMe
- نظام التشغيل: Ubuntu 22.04 LTS

### 2. تثبيت الأساسيات
```bash
ssh root@your-server-ip

# تحديث النظام
apt update && apt upgrade -y

# Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# PostgreSQL 16
apt install -y postgresql postgresql-contrib

# Redis
apt install -y redis-server

# FFmpeg
apt install -y ffmpeg

# Nginx (reverse proxy)
apt install -y nginx

# PM2 (process manager)
npm install -g pm2
```

### 3. إعداد PostgreSQL
```bash
sudo -u postgres psql

CREATE USER ytuser WITH PASSWORD 'strong_password_here';
CREATE DATABASE ytclone OWNER ytuser;
\q
```

### 4. نشر الكود
```bash
# انسخ المشروع للسيرفر
cd /var/www
git clone your-repo-url youtube-clone
cd youtube-clone

# Backend
cd backend
cp .env.example .env
# عدل .env بإعدادات الإنتاج
npm install
npm run migrate

# Frontend
cd ../frontend
npm install
npm run build
```

---

## ⚙️ .env (Production)

```env
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://ytuser:strong_password_here@localhost:5432/ytclone
REDIS_URL=redis://localhost:6379
JWT_SECRET=use-a-very-long-random-string-here
JWT_REFRESH_SECRET=another-long-random-string
JWT_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Backblaze B2
B2_ENDPOINT=https://s3.us-west-004.backblazeb2.com
B2_BUCKET=yt-clone-videos
B2_KEY_ID=your-key-id
B2_APP_KEY=your-app-key
B2_REGION=us-west-004

CORS_ORIGIN=https://yourdomain.com
MAX_VIDEO_SIZE=2147483648
```

---

## 🚀 PM2 Configuration

```javascript
// ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'yt-api',
      script: './backend/src/index.js',
      instances: 2,
      exec_mode: 'cluster',
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'yt-worker',
      script: './backend/src/workers/videoProcessor.js',
      instances: 1,
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'yt-frontend',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: './frontend',
      instances: 1,
      env: { NODE_ENV: 'production', PORT: 3000 },
    },
  ],
};
```

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

---

## 🌐 Nginx Configuration

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    # SSL (use Cloudflare or Let's Encrypt)
    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    # Max upload size
    client_max_body_size 2G;

    # API
    location /api/ {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 600s;
    }

    # Frontend
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    # HLS Video streaming
    location /uploads/ {
        alias /var/www/youtube-clone/backend/uploads/;
        add_header Access-Control-Allow-Origin *;
        add_header Cache-Control "public, max-age=31536000";
    }
}
```

---

## 💰 Monthly Cost Estimate

| Service | Plan | Monthly Cost |
|---------|------|-------------|
| **Contabo VPS S** | 8 vCPU, 24GB RAM, 200GB NVMe | ~$6 |
| **Backblaze B2** | $0.006/GB stored, $0.01/GB download | ~$5-10 (بداية) |
| **Cloudflare CDN** | Free plan | $0 (باندويث مجاني!) |
| **Domain** | .com domain | ~$1/month |
| **Total (بداية)** | | **~$12-17/شهر** |

> لما تكبر المنصة، السيرفر هو اللي غيتطور أولاً (Contabo VPS L أو Hetzner dedicated).

---

## 📈 Scalability Path

1. **0 → 10K users**: Contabo VPS S يكفي
2. **10K → 100K**: Contabo VPS L / Hetzner dedicated + separate DB server
3. **100K+**: Add multiple API servers + load balancer + CDN edge caching
4. **Millions**: Microservices architecture (separate video processing, API, auth)

---

## 🔧 Monitoring

```bash
# PM2 monitoring
pm2 monit

# Queue monitoring (add Bull Board)
npm install @bull-board/express
# Access at /admin/queues

# Database monitoring
sudo -u postgres psql -d ytclone
SELECT count(*) FROM videos;
SELECT pg_size_pretty(pg_database_size('ytclone'));

# Disk space
df -h
```
