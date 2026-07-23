# 🇲🇦 YouTube Clone - Database Schema

> تصميم قاعدة البيانات الكامل لمنصة مشاركة الفيديوهات

---

## 📊 PostgreSQL Tables

### 1. users — المستخدمين
```sql
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         VARCHAR(255) UNIQUE NOT NULL,
  username      VARCHAR(50) UNIQUE NOT NULL,
  display_name  VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  avatar_url    TEXT,
  banner_url    TEXT,
  description   TEXT DEFAULT '',
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 2. channels — القنوات
```sql
CREATE TABLE channels (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name          VARCHAR(100) NOT NULL,
  handle        VARCHAR(50) UNIQUE NOT NULL,  -- @channel_handle
  description   TEXT DEFAULT '',
  avatar_url    TEXT,
  banner_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

### 3. videos — الفيديوهات
```sql
CREATE TABLE videos (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id      UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  title           VARCHAR(200) NOT NULL,
  description     TEXT DEFAULT '',
  thumbnail_url   TEXT,
  duration        INTEGER DEFAULT 0,           -- بالثواني
  visibility      VARCHAR(20) DEFAULT 'public', -- public | unlisted | private
  processing_status VARCHAR(30) DEFAULT 'processing', -- processing | ready | failed
  -- HLS manifest
  hls_url         TEXT,                         -- رابط master.m3u8
  -- resolutions
  available_resolutions TEXT[] DEFAULT '{}',    -- ['360p', '720p', '1080p']
  -- meta
  category        VARCHAR(50),
  tags            TEXT[] DEFAULT '{}',
  language        VARCHAR(10) DEFAULT 'ar',
  -- stats (materialized for performance)
  view_count      BIGINT DEFAULT 0,
  like_count      BIGINT DEFAULT 0,
  dislike_count   BIGINT DEFAULT 0,
  comment_count   BIGINT DEFAULT 0,
  -- timestamps
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  published_at    TIMESTAMPTZ
);

CREATE INDEX idx_videos_channel ON videos(channel_id);
CREATE INDEX idx_videos_published ON videos(published_at DESC) WHERE visibility = 'public';
CREATE INDEX idx_videos_category ON videos(category);
```

### 4. video_files — ملفات الفيديو المتعددة الجودات
```sql
CREATE TABLE video_files (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id    UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  resolution  VARCHAR(10) NOT NULL,    -- '360p', '720p', '1080p'
  file_path   TEXT NOT NULL,           -- المسار فـ Backblaze B2
  file_size   BIGINT DEFAULT 0,        -- الحجم بالبايت
  bitrate     INTEGER,                 -- معدل البت
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(video_id, resolution)
);
```

### 5. subscriptions — الاشتراكات
```sql
CREATE TABLE subscriptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel_id      UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  notify          BOOLEAN DEFAULT TRUE,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(subscriber_id, channel_id)
);

CREATE INDEX idx_subs_subscriber ON subscriptions(subscriber_id);
CREATE INDEX idx_subs_channel ON subscriptions(channel_id);
```

### 6. comments — التعليقات
```sql
CREATE TABLE comments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id      UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id     UUID REFERENCES comments(id) ON DELETE CASCADE, -- للردود
  content       TEXT NOT NULL,
  like_count    INTEGER DEFAULT 0,
  is_pinned     BOOLEAN DEFAULT FALSE,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_comments_video ON comments(video_id, created_at DESC);
CREATE INDEX idx_comments_parent ON comments(parent_id);
```

### 7. likes — الإعجابات
```sql
CREATE TABLE likes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id    UUID REFERENCES videos(id) ON DELETE CASCADE,
  comment_id  UUID REFERENCES comments(id) ON DELETE CASCADE,
  type        VARCHAR(10) NOT NULL DEFAULT 'like', -- 'like' | 'dislike'
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  -- إما video_id أو comment_id، مش الاثنين معًا
  CONSTRAINT chk_target CHECK (
    (video_id IS NOT NULL AND comment_id IS NULL) OR
    (video_id IS NULL AND comment_id IS NOT NULL)
  ),
  UNIQUE(user_id, video_id, comment_id)
);

CREATE INDEX idx_likes_video ON likes(video_id);
CREATE INDEX idx_likes_comment ON likes(comment_id);
```

### 8. playlists — قوائم التشغيل
```sql
CREATE TABLE playlists (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id  UUID NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  description TEXT DEFAULT '',
  visibility  VARCHAR(20) DEFAULT 'public',
  video_count INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### 9. playlist_videos — فيديوهات قائمة التشغيل
```sql
CREATE TABLE playlist_videos (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id UUID NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  video_id    UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  position    INTEGER NOT NULL,
  added_at    TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(playlist_id, video_id)
);

CREATE INDEX idx_plv_playlist ON playlist_videos(playlist_id, position);
```

### 10. watch_history — سجل المشاهدة
```sql
CREATE TABLE watch_history (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id      UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  watched_at    TIMESTAMPTZ DEFAULT NOW(),
  progress      INTEGER DEFAULT 0,  -- نسبة التقدم (%)
  UNIQUE(user_id, video_id)
);

CREATE INDEX idx_history_user ON watch_history(user_id, watched_at DESC);
```

### 11. notifications — الإشعارات
```sql
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        VARCHAR(30) NOT NULL,  -- 'new_video', 'new_comment', 'like', 'subscription'
  message     TEXT NOT NULL,
  data        JSONB DEFAULT '{}',    -- { video_id, channel_id, ... }
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notif_user ON notifications(user_id, created_at DESC);
```

### 12. reports — البلاغات
```sql
CREATE TABLE reports (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  video_id    UUID REFERENCES videos(id) ON DELETE CASCADE,
  comment_id  UUID REFERENCES comments(id) ON DELETE CASCADE,
  reason      VARCHAR(50) NOT NULL,
  details     TEXT,
  status      VARCHAR(20) DEFAULT 'pending', -- pending | reviewed | resolved
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 📈 Materialized Views — للإحصائيات السريعة

```sql
-- تحديث عدد المشاهدات والإعجابات بشكل دوري
CREATE MATERIALIZED VIEW video_stats AS
SELECT 
  v.id,
  v.view_count,
  COUNT(DISTINCT l.id) FILTER (WHERE l.type = 'like') AS actual_likes,
  COUNT(DISTINCT l.id) FILTER (WHERE l.type = 'dislike') AS actual_dislikes,
  COUNT(DISTINCT c.id) AS actual_comments
FROM videos v
LEFT JOIN likes l ON l.video_id = v.id
LEFT JOIN comments c ON c.video_id = v.id
GROUP BY v.id;
```

---

## 🗂️ Redis Structure (BullMQ Queues)

```
bull:video-processing    → طابور معالجة الفيديوهات
bull:video-processing:1  → Job data: { videoId, rawFilePath, resolutions[] }

video:{id}:progress      → نسبة تقدم المعالجة مؤقتًا
channel:{id}:subs        → عداد المشتركين للقناة (للتخزين المؤقت السريع)
trending:videos          → ZSET للفيديوهات الرائجة
```

---

## ☁️ Storage Structure (Backblaze B2)

```
bucket: yt-clone-videos/
├── raw/{videoId}.mp4              ← الفيديو الأصلي قبل المعالجة
├── hls/{videoId}/
│   ├── master.m3u8                ← المانيفست الرئيسي
│   ├── 360p/
│   │   ├── index.m3u8
│   │   └── segment-0000.ts
│   ├── 720p/
│   │   ├── index.m3u8
│   │   └── segment-0000.ts
│   └── 1080p/
│       ├── index.m3u8
│       └── segment-0000.ts
└── thumbnails/{videoId}.webp      ← الصورة المصغرة

bucket: yt-clone-avatars/
└── {userId}.webp
```

---

## 🔐 Row Level Security (RLS) — اختياري

```sql
-- تطبيق سياسات الأمان على مستوى الصفوف
ALTER TABLE videos ENABLE ROW LEVEL SECURITY;

-- أي شخص يقدر يشوف الفيديوهات العامة
CREATE POLICY "Public videos are viewable" ON videos
  FOR SELECT USING (visibility = 'public');

-- صاحب القناة فقط يقدر يعدل
CREATE POLICY "Channel owner can update" ON videos
  FOR UPDATE USING (
    channel_id IN (SELECT id FROM channels WHERE user_id = auth.uid())
  );
```

---

## 📊 Entity Relationship Diagram (مختصر)

```
users ──1:1── channels ──1:N── videos ──1:N── comments
  │                 │                    │
  │                 │                    └── 1:N ── likes
  │                 │                    └── 1:N ── video_files
  │                 │
  │                 └── N:M ── subscriptions (via users)
  │                 └── 1:N ── playlists ── N:M ── playlist_videos
  │
  └── 1:N ── watch_history
  └── 1:N ── notifications
  └── 1:N ── reports
```
