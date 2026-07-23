# 🇲🇦 YouTube Clone - Video Processing Pipeline

> كيفاش كتتم معالجة الفيديو من الرفع حتى البث

---

## 🔄 Workflow الكامل

```
[User Uploads Video]
       │
       ▼
[Tus Server] ── يستقبل الفيديو على أجزاء ← قابل للاستئناف
       │
       ▼
[/raw/{videoId}.mp4] ── تخزين مؤقت على السيرفر
       │
       ▼
[BullMQ Queue] ← إضافة Job للمعالجة
       │
       ▼
[FFmpeg Worker] ── معالجة الفيديو:
  │  ├── إنشاء thumbnails (3 صور للاختيار)
  │  ├── تقطيع لـ HLS (360p, 720p, 1080p)
  │  ├── إنشاء master.m3u8
  │  └── Watermark اختياري
       │
       ▼
[/hls/{videoId}/...] ── رفع الملفات لـ Backblaze B2
       │
       ▼
[Update DB] ← status = 'ready', hls_url = ...
       │
       ▼
[Notification] ← إشعار للمشتركين
```

---

## 🎬 FFmpeg Commands

### 1. إنشاء الصور المصغرة (Thumbnails)
```bash
# 3 صور من توقيتات مختلفة (% من مدة الفيديو)
ffmpeg -i input.mp4 \
  -vf "thumbnail,scale=1280:720" \
  -frames:v 1 -ss 00:00:05 thumbnail_1.webp

ffmpeg -i input.mp4 \
  -vf "thumbnail,scale=1280:720" \
  -frames:v 1 -ss 00:00:30 thumbnail_2.webp

ffmpeg -i input.mp4 \
  -vf "thumbnail,scale=1280:720" \
  -frames:v 1 -ss 00:01:00 thumbnail_3.webp
```

### 2. التقطيع لـ HLS (360p)
```bash
ffmpeg -i input.mp4 \
  -vf "scale=640:360" \
  -c:v libx264 -preset veryfast -crf 28 \
  -c:a aac -b:a 96k \
  -hls_time 6 -hls_list_size 0 \
  -hls_segment_filename "360p/segment-%04d.ts" \
  360p/index.m3u8
```

### 3. التقطيع لـ HLS (720p)
```bash
ffmpeg -i input.mp4 \
  -vf "scale=1280:720" \
  -c:v libx264 -preset veryfast -crf 23 \
  -c:a aac -b:a 128k \
  -hls_time 6 -hls_list_size 0 \
  -hls_segment_filename "720p/segment-%04d.ts" \
  720p/index.m3u8
```

### 4. التقطيع لـ HLS (1080p)
```bash
ffmpeg -i input.mp4 \
  -vf "scale=1920:1080" \
  -c:v libx264 -preset veryfast -crf 20 \
  -c:a aac -b:a 192k \
  -hls_time 6 -hls_list_size 0 \
  -hls_segment_filename "1080p/segment-%04d.ts" \
  1080p/index.m3u8
```

### 5. إنشاء master.m3u8
```m3u8
#EXTM3U
#EXT-X-VERSION:3
#EXT-X-STREAM-INF:BANDWIDTH=800000,RESOLUTION=640x360
360p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=2800000,RESOLUTION=1280x720
720p/index.m3u8
#EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080
1080p/index.m3u8
```

---

## ⚙️ BullMQ Worker Code (Node.js)

```javascript
// workers/videoProcessor.js
const { Worker } = require('bullmq');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const path = require('path');
const fs = require('fs/promises');
const { uploadToB2, deleteLocalFile } = require('../services/storage');
const { updateVideoStatus } = require('../services/video');
const { createNotification } = require('../services/notifications');

const RESOLUTIONS = [
  { name: '360p',  width: 640,  height: 360,  crf: 28, audioBitrate: '96k' },
  { name: '720p',  width: 1280, height: 720,  crf: 23, audioBitrate: '128k' },
  { name: '1080p', width: 1920, height: 1080, crf: 20, audioBitrate: '192k' },
];

async function processVideo(job) {
  const { videoId, rawFilePath } = job.data;
  const workDir = path.join('/tmp/processing', videoId);
  
  try {
    // تحديث التقدم
    await job.updateProgress(10);
    await updateVideoStatus(videoId, 'processing');
    
    // إنشاء مجلد العمل
    await fs.mkdir(workDir, { recursive: true });
    
    // --- الخطوة 1: إنشاء thumbnails ---
    await job.updateProgress(15);
    const thumbPaths = await generateThumbnails(rawFilePath, workDir, videoId);
    
    // رفع thumbnails لـ B2
    const thumbnailUrls = [];
    for (const thumbPath of thumbPaths) {
      const url = await uploadToB2(thumbPath, `thumbnails/${videoId}/${path.basename(thumbPath)}`);
      thumbnailUrls.push(url);
    }
    
    await job.updateProgress(25);
    
    // --- الخطوة 2: معالجة كل جودة ---
    const availableResolutions = [];
    let masterPlaylist = '#EXTM3U\n#EXT-X-VERSION:3\n';
    
    for (let i = 0; i < RESOLUTIONS.length; i++) {
      const res = RESOLUTIONS[i];
      const resDir = path.join(workDir, res.name);
      await fs.mkdir(resDir, { recursive: true });
      
      const cmd = [
        'ffmpeg -y',
        `-i "${rawFilePath}"`,
        `-vf "scale=${res.width}:${res.height}:force_original_aspect_ratio=decrease,pad=${res.width}:${res.height}:(ow-iw)/2:(oh-ih)/2"`,
        `-c:v libx264 -preset veryfast -crf ${res.crf}`,
        `-c:a aac -b:a ${res.audioBitrate}`,
        '-hls_time 6 -hls_list_size 0 -hls_flags independent_segments',
        `-hls_segment_filename "${resDir}/segment-%04d.ts"`,
        `"${resDir}/index.m3u8"`
      ].join(' ');
      
      console.log(`🎬 Processing ${res.name}...`);
      await execAsync(cmd, { timeout: 600000 }); // 10 min timeout
      
      // رفع لـ B2
      await uploadHLSFiles(resDir, videoId, res.name);
      
      // إضافة لـ master playlist
      const bandwidth = res.name === '360p' ? 800000 : (res.name === '720p' ? 2800000 : 5000000);
      masterPlaylist += `#EXT-X-STREAM-INF:BANDWIDTH=${bandwidth},RESOLUTION=${res.width}x${res.height}\n`;
      masterPlaylist += `${res.name}/index.m3u8\n`;
      
      availableResolutions.push(res.name);
      
      // تحديث التقدم
      const progress = 25 + ((i + 1) / RESOLUTIONS.length) * 60;
      await job.updateProgress(Math.round(progress));
    }
    
    await job.updateProgress(85);
    
    // --- الخطوة 3: حفظ ورفع master.m3u8 ---
    const masterPath = path.join(workDir, 'master.m3u8');
    await fs.writeFile(masterPath, masterPlaylist);
    const hlsUrl = await uploadToB2(masterPath, `hls/${videoId}/master.m3u8`);
    
    await job.updateProgress(95);
    
    // --- الخطوة 4: تحديث قاعدة البيانات ---
    await updateVideoStatus(videoId, 'ready', {
      hls_url: hlsUrl,
      thumbnail_url: thumbnailUrls[0],
      available_resolutions: availableResolutions,
      processing_status: 'ready',
    });
    
    // --- الخطوة 5: إشعار المشتركين ---
    await createNotification(videoId, 'new_video');
    
    // --- تنظيف ---
    await fs.rm(workDir, { recursive: true, force: true });
    await deleteLocalFile(rawFilePath);
    
    await job.updateProgress(100);
    console.log(`✅ Video ${videoId} processed successfully!`);
    
  } catch (error) {
    console.error(`❌ Processing failed for ${videoId}:`, error);
    await updateVideoStatus(videoId, 'failed', {
      processing_status: 'failed',
    });
    throw error;
  }
}

// Worker setup
const worker = new Worker('video-processing', processVideo, {
  connection: { host: 'localhost', port: 6379 },
  concurrency: 2, // معالجة فيديوهين ف نفس الوقت
  limiter: { max: 5, duration: 60000 }, // حد أقصى 5 فيديوهات ف الدقيقة
});

console.log('🎬 Video processing worker started');
```

---

## 📤 Tus Upload Handler

```javascript
// routes/upload.js
const { Server } = require('@tus/server');
const { FileStore } = require('@tus/file-store');
const path = require('path');
const { addToProcessingQueue } = require('../workers/queue');

const tusServer = new Server({
  path: '/api/videos/upload',
  datastore: new FileStore({ directory: path.join(__dirname, '../../uploads') }),
  
  onUploadCreate: async (req, res, upload) => {
    // التحقق من التوكن
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) throw { status_code: 401, body: 'Unauthorized' };
    
    // تخزين userId ف metadata
    const user = jwt.verify(token, process.env.JWT_SECRET);
    upload.metadata = { userId: user.id };
    return res;
  },
  
  onUploadFinish: async (req, res, upload) => {
    const { id, size, metadata, storage } = upload;
    const filePath = storage.path; // المسار الفعلي للملف
    
    // إنشاء سجل فديو في قاعدة البيانات
    const video = await createVideoRecord({
      userId: metadata.userId,
      title: upload.metadata.title || 'Untitled',
      description: upload.metadata.description || '',
      fileSize: size,
      rawFilePath: filePath,
    });
    
    // إضافة لطابور المعالجة
    await addToProcessingQueue({
      videoId: video.id,
      rawFilePath: filePath,
    });
    
    return res;
  },
});
```

---

## 🔄 Queue Producer

```javascript
// workers/queue.js
const { Queue } = require('bullmq');

const videoQueue = new Queue('video-processing', {
  connection: { host: 'localhost', port: 6379 },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 50,
    removeOnFail: 100,
  },
});

async function addToProcessingQueue({ videoId, rawFilePath }) {
  await videoQueue.add(`process-${videoId}`, {
    videoId,
    rawFilePath,
  }, {
    jobId: videoId, // منع التكرار
  });
}

module.exports = { videoQueue, addToProcessingQueue };
```

---

## 📊 Progress Tracking — WebSocket/SSE

```javascript
// للتواصل مع الفرونت End
GET /api/videos/:id/processing-progress (SSE)

// الرد:
event: progress
data: { "videoId": "xxx", "status": "processing", "progress": 45 }

data: { "videoId": "xxx", "status": "ready", "hlsUrl": "...", "thumbnailUrl": "..." }
```
