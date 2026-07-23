# 🇲🇦 YouTube Clone - API Design

> جميع Routes تاع الـ REST API

## 🔐 Authentication

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | تسجيل مستخدم جديد |
| POST | `/api/auth/login` | تسجيل الدخول (يرجع JWT) |
| POST | `/api/auth/refresh` | تجديد التوكن |
| POST | `/api/auth/logout` | تسجيل الخروج |

**Register Body:**
```json
{
  "email": "user@example.com",
  "username": "cooluser",
  "displayName": "Cool User",
  "password": "securepass123"
}
```

---

## 👤 Users & Channels

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/users/me` | معلومات المستخدم الحالي |
| PUT | `/api/users/me` | تحديث الملف الشخصي |
| GET | `/api/users/:username` | معلومات مستخدم عامة |
| GET | `/api/channels/:handle` | معلومات القناة + الإحصائيات |
| PUT | `/api/channels/:handle` | تحديث القناة (المالك فقط) |
| GET | `/api/channels/:handle/videos` | فيديوهات القناة |
| GET | `/api/channels/:handle/playlists` | قوائم تشغيل القناة |

---

## 🎬 Videos — الأساسية

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/videos` | جميع الفيديوهات العامة (pagination) |
| GET | `/api/videos/:id` | تفاصيل فيديو معين |
| POST | `/api/videos/upload` | **رفع فيديو جديد** (Tus protocol) |
| PUT | `/api/videos/:id` | تعديل بيانات الفيديو |
| DELETE | `/api/videos/:id` | حذف فيديو |
| GET | `/api/videos/:id/stream/:res/master.m3u8` | Streaming - HLS manifest |
| GET | `/api/videos/:id/stream/:res/segment-:num.ts` | Streaming - HLS segments |

**Upload Flow:**
```
1. POST /api/videos/init-upload
   → Body: { title, description, category, tags, fileSize, mimeType }
   → Response: { uploadId, uploadUrl (Tus endpoint), videoId }

2. PATCH /api/videos/upload/{uploadId} (Tus protocol)
   → رفع الفيديو على أجزاء قابل للاستئناف

3. بعد اكتمال الرفع ← الفيديو يدخل طابور BullMQ للمعالجة

4. GET /api/videos/{id}/status
   → Response: { status: "processing" | "ready" | "failed", progress: 45 }
```

---

## 🏷️ Search & Discovery

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/search?q=keyword&type=video|channel|playlist` | البحث |
| GET | `/api/trending` | الفيديوهات الرائجة |
| GET | `/api/categories` | الفئات المتاحة |
| GET | `/api/categories/:slug` | فيديوهات فئة معينة |
| GET | `/api/recommended` | فيديوهات مقترحة (للمستخدم) |

---

## 💬 Comments

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/videos/:id/comments` | تعليقات الفيديو (pagination) |
| POST | `/api/videos/:id/comments` | إضافة تعليق |
| PUT | `/api/comments/:id` | تعديل تعليق |
| DELETE | `/api/comments/:id` | حذف تعليق |
| POST | `/api/comments/:id/replies` | إضافة رد |
| GET | `/api/comments/:id/replies` | جلب الردود |

---

## 👍 Interactions

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/likes` | إعجاب/عدم إعجاب `{ targetType, targetId, type }` |
| DELETE | `/api/likes/:id` | إزالة الإعجاب |
| GET | `/api/likes/status?videoId=xxx` | حالة الإعجاب للمستخدم |

---

## 📌 Subscriptions

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/subscriptions` | اشتراك `{ channelId }` |
| DELETE | `/api/subscriptions/:channelId` | إلغاء الاشتراك |
| GET | `/api/subscriptions/me` | اشتراكاتي |
| GET | `/api/subscriptions/feed` | فيديوهات المشتركين (الصفحة الرئيسية) |

---

## 📋 Playlists

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/playlists` | إنشاء قائمة تشغيل |
| GET | `/api/playlists/:id` | تفاصيل القائمة |
| PUT | `/api/playlists/:id` | تعديل القائمة |
| DELETE | `/api/playlists/:id` | حذف القائمة |
| POST | `/api/playlists/:id/videos` | إضافة فيديو |
| DELETE | `/api/playlists/:id/videos/:videoId` | إزالة فيديو |

---

## 📜 History & Watch Later

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/history` | سجل المشاهدة |
| POST | `/api/history` | تسجيل مشاهدة `{ videoId, progress }` |
| DELETE | `/api/history/:videoId` | حذف من السجل |
| DELETE | `/api/history` | مسح السجل كاملًا |

---

## 🔔 Notifications

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/notifications` | الإشعارات |
| GET | `/api/notifications/unread-count` | عدد غير المقروء |
| PUT | `/api/notifications/:id/read` | تعليم كمقروء |
| PUT | `/api/notifications/read-all` | تعليم الكل مقروء |

---

## 🛡️ Admin

| Method | Route | Description |
|--------|-------|-------------|
| GET | `/api/admin/reports` | البلاغات |
| PUT | `/api/admin/reports/:id` | معالجة بلاغ |
| DELETE | `/api/admin/videos/:id` | حذف فيديو (إداري) |
| PUT | `/api/admin/users/:id/ban` | حظر مستخدم |

---

## 🔑 Authentication Middleware

كل الـ Routes اللي كتطلب تسجيل دخول تستخدم middleware:

```javascript
// auth middleware
const authenticate = (req, res, next) => {
  const token = req.cookies.access_token || req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};
```

---

## 📤 Response Format (Standard)

كل الردود تكون بهذا الشكل:

**نجاح:**
```json
{
  "success": true,
  "data": { ... },
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "hasMore": true
  }
}
```

**خطأ:**
```json
{
  "success": false,
  "error": {
    "code": "VIDEO_NOT_FOUND",
    "message": "الفيديو غير موجود"
  }
}
```
