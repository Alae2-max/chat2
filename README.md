# 🇲🇦 YouClone — YouTube Clone (Full Stack)

> منصة مشاركة فيديو كاملة مشابهة ليوتيوب — مبنية بـ Next.js + Node.js + PostgreSQL

---

## 📁 Project Structure

```
youtube-clone/
├── docs/
│   ├── 01-database-schema.md     ← تصميم قاعدة البيانات (12 جدول)
│   ├── 02-api-routes.md          ← جميع API Routes (50+ endpoint)
│   └── 03-video-processing.md    ← معالجة الفيديو (FFmpeg + BullMQ)
│
├── backend/
│   ├── package.json
│   ├── .env.example              ← المتغيرات البيئية
│   ├── start.js                  ← تشغيل الـ API + Worker معًا
│   └── src/
│       ├── index.js              ← Express server entry
│       ├── db/
│       │   ├── pool.js           ← PostgreSQL connection pool
│       │   └── migrate.js        ← Database migration script
│       ├── middleware/
│       │   └── auth.js           ← JWT authentication
│       ├── validators/
│       │   └── index.js          ← Zod validation schemas
│       ├── workers/
│       │   ├── queue.js          ← BullMQ queue producer
│       │   └── videoProcessor.js ← FFmpeg HLS processing worker
│       ├── services/
│       │   └── notifications.js  ← Notification system
│       └── routes/
│           ├── auth.js           ← Register/Login/Refresh/Logout
│           ├── users.js          ← User profile
│           ├── channels.js       ← Channel management
│           ├── videos.js         ← Video CRUD + comments + related
│           ├── upload.js         ← Video upload (Multer)
│           ├── comments.js       ← Comments + replies
│           ├── subscriptions.js  ← Subscribe/Unsubscribe
│           ├── likes.js          ← Like/Dislike toggle
│           ├── playlists.js      ← Playlists CRUD
│           ├── history.js        ← Watch history
│           ├── notifications.js  ← User notifications
│           ├── search.js         ← Full-text search + suggestions
│           └── admin.js          ← Admin panel
│
└── frontend/
    ├── package.json
    ├── next.config.js
    ├── tailwind.config.js
    └── src/
        ├── app/
        │   ├── layout.js             ← Root layout (RTL Arabic)
        │   ├── globals.css            ← Tailwind + Video.js styling
        │   ├── page.js                ← Homepage (video grid + categories)
        │   ├── watch/[id]/page.js     ← Video watch page
        │   ├── search/page.js         ← Search results
        │   ├── upload/page.js         ← Video upload page
        │   ├── auth/login/page.js     ← Login/Register
        │   └── channel/[handle]/page.js ← Channel page
        ├── components/
        │   ├── Navbar.jsx             ← Top navigation bar
        │   ├── Sidebar.jsx            ← Left sidebar (RTL)
        │   ├── VideoCard.jsx          ← Video thumbnail card + Grid
        │   ├── VideoPlayer.jsx        ← Video.js HLS player
        │   ├── VideoInfo.jsx          ← Video details + like/subscribe
        │   └── CommentsSection.jsx    ← Comments + replies
        ├── lib/
        │   ├── api.js                 ← Axios client with all API functions
        │   └── utils.js               ← Format utilities (AR locale)
        └── store/
            └── authStore.js           ← Zustand auth state
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 14 + React 18 | SSR/SSG, SEO optimized |
| **Styling** | Tailwind CSS | Dark theme, fully RTL |
| **Player** | Video.js | HLS streaming player |
| **Backend** | Node.js + Express | REST API |
| **Database** | PostgreSQL | User/video/comments/subscriptions |
| **Queue** | BullMQ + Redis | Video processing jobs |
| **Video** | FFmpeg | HLS transcoding (360p/720p/1080p) |
| **Storage** | Backblaze B2 (S3) | Video file storage |
| **CDN** | Cloudflare | Free video delivery |
| **Server** | Contabo/Hetzner | Cheap high-spec hosting |
| **Auth** | JWT (access + refresh) | Secure authentication |
| **Validation** | Zod | Request validation |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- FFmpeg + FFprobe

### 1. Database
```bash
cd backend
cp .env.example .env
# Edit .env with your credentials

# Create database
createdb ytclone

# Run migrations
npm run migrate
```

### 2. Backend
```bash
cd backend
npm install
npm run dev          # Development (API + Worker)

# Or separately:
npm start            # API only
node src/workers/videoProcessor.js  # Worker only
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

---

## 📡 API Endpoints (Quick Reference)

| Category | Endpoints |
|----------|-----------|
| **Auth** | `POST /api/auth/register`, `/login`, `/refresh`, `/logout` |
| **Videos** | `GET /api/videos`, `POST /upload`, `GET /:id`, `PUT /:id`, `DELETE /:id` |
| **Comments** | `GET /api/videos/:id/comments`, `POST /api/videos/:id/comments` |
| **Likes** | `POST /api/likes`, `GET /api/likes/status` |
| **Subscriptions** | `POST /api/subscriptions`, `GET /me`, `DELETE /:channelId` |
| **Playlists** | `CRUD /api/playlists` |
| **History** | `GET /api/history`, `POST`, `DELETE` |
| **Search** | `GET /api/search?q=&type=`, `GET /api/search/suggestions` |
| **Channels** | `GET /api/channels/:handle`, `PUT /:handle` |
| **Notifications** | `GET /api/notifications`, `GET /unread-count` |
| **Admin** | `GET /api/admin/reports`, `PUT /reports/:id` |

---

## 🎬 Video Processing Flow

1. User uploads video → stored in `/uploads/raw/`
2. Job added to BullMQ → FFmpeg Worker picks it up
3. FFmpeg generates:
   - 3 thumbnails (10%, 30%, 50% of video)
   - HLS segments: 360p, 720p, 1080p (x264)
   - master.m3u8 manifest
4. All files uploaded to Backblaze B2
5. Database updated: `status = 'ready'`, `hls_url`, `thumbnail_url`
6. Subscribers notified

---

## 🔒 Security

- Passwords: bcrypt (12 rounds)
- JWT: Access (15m) + Refresh (7d) tokens
- CORS: Whitelisted origin
- Helmet: Security headers
- Input validation: Zod
- File upload: Size + type validation

---

## 📊 Key Features

✅ Video upload with progress tracking  
✅ HLS adaptive streaming (360p/720p/1080p)  
✅ Dark theme YouTube-like UI (fully RTL Arabic)  
✅ User channels with subscriptions  
✅ Comments with nested replies  
✅ Like/dislike system  
✅ Playlists management  
✅ Watch history  
✅ Full-text search with suggestions  
✅ Trending videos  
✅ Notification system  
✅ Admin panel (reports, moderation)  
✅ Responsive design (mobile + desktop)

---

## ⚠️ Production Deployment

For production:
1. Set `NODE_ENV=production`
2. Use strong `JWT_SECRET`
3. Configure Backblaze B2 credentials
4. Set up Cloudflare CDN
5. Use PM2 or Docker for process management
6. Enable HTTPS (Cloudflare provides free SSL)
7. Set up regular database backups
8. Configure rate limiting (express-rate-limit)
9. Monitor queue with Bull Board (`/admin/queues`)

---

## 🎯 Next Steps

1. **Configure Backblaze B2** storage upload in `videoProcessor.js`
2. **Set up Redis** connection in `workers/queue.js` and `.env`
3. **Create placeholder images** (`/public/placeholder-thumb.jpg`, `/public/placeholder-avatar.jpg`)
4. **Implement WebSocket/SSE** for processing progress
5. **Add view counting** with Redis for performance
6. **Implement recommendation algorithm** (collaborative filtering)
7. **Add email verification** for user registration

---

> 🚀 **حظ موفق! هاد المشروع طموح ولكن قابل للتنفيذ. تذكر أن يوتيوب بدأ صغيرًا أيضًا!**
