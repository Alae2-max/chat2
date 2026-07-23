const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { addToProcessingQueue } = require('../workers/queue');
const { query } = require('../db/pool');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const router = Router();

// Ensure upload directories exist
const UPLOAD_DIR = process.env.TUS_UPLOAD_DIR || './uploads';
const RAW_DIR = path.join(UPLOAD_DIR, 'raw');
const TMP_DIR = path.join(UPLOAD_DIR, 'tmp');

[UPLOAD_DIR, RAW_DIR, TMP_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ─── Multer for simple uploads (fallback) ────────
const storage = multer.diskStorage({
  destination: TMP_DIR,
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_VIDEO_SIZE) || 2 * 1024 * 1024 * 1024 }, // 2GB
  fileFilter: (req, file, cb) => {
    const allowed = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('نوع الملف غير مدعوم. الأنواع المدعومة: MP4, WebM, MOV, AVI'));
    }
  },
});

// ─── POST /api/videos/upload — Upload video ──────
router.post('/upload', authenticate, upload.single('video'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_FILE', message: 'لم يتم رفع أي ملف' },
      });
    }

    const { title, description, category, tags, visibility } = req.body;

    if (!title) {
      // Clean up
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_TITLE', message: 'عنوان الفيديو مطلوب' },
      });
    }

    // Get user's channel
    const channelResult = await query(
      'SELECT id FROM channels WHERE user_id = $1',
      [req.user.id]
    );

    if (channelResult.rows.length === 0) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        error: { code: 'NO_CHANNEL', message: 'يجب إنشاء قناة أولاً' },
      });
    }

    const channelId = channelResult.rows[0].id;
    const parsedTags = tags ? (Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim())) : [];

    // Move to raw storage
    const rawFilename = `${crypto.randomUUID()}${path.extname(req.file.originalname)}`;
    const rawPath = path.join(RAW_DIR, rawFilename);
    fs.renameSync(req.file.path, rawPath);

    // Create video record
    const videoResult = await query(
      `INSERT INTO videos (channel_id, title, description, category, tags, visibility, processing_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'processing')
       RETURNING id, title, processing_status`,
      [channelId, title, description || '', category || null, parsedTags, visibility || 'public']
    );

    const video = videoResult.rows[0];

    // Add to processing queue
    await addToProcessingQueue({
      videoId: video.id,
      rawFilePath: rawPath,
    });

    // Update channel video count
    await query(
      'UPDATE channels SET video_count = video_count + 1 WHERE id = $1',
      [channelId]
    );

    res.status(201).json({
      success: true,
      data: {
        ...video,
        message: 'تم رفع الفيديو وجاري معالجته',
      },
    });
  } catch (err) {
    // Clean up on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }
    next(err);
  }
});

// ─── GET /api/videos/:id/status — Processing status
router.get('/:id/status', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT v.id, v.processing_status, v.title, v.thumbnail_url, v.hls_url,
              v.available_resolutions, v.duration
       FROM videos v
       JOIN channels c ON c.id = v.channel_id
       WHERE v.id = $1 AND c.user_id = $2`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
