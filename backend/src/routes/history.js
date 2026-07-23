const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── GET /api/history ────────────────────────────
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT h.*, v.title, v.thumbnail_url, v.duration,
              c.name AS channel_name, c.handle AS channel_handle
       FROM watch_history h
       JOIN videos v ON v.id = h.video_id
       JOIN channels c ON c.id = v.channel_id
       WHERE h.user_id = $1
       ORDER BY h.watched_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );

    const countRes = await query(
      'SELECT COUNT(*) FROM watch_history WHERE user_id = $1',
      [req.user.id]
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: Number(countRes.rows[0].count),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/history ───────────────────────────
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { videoId, progress = 0 } = req.body;

    if (!videoId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_VIDEO', message: 'معرف الفيديو مطلوب' },
      });
    }

    await query(
      `INSERT INTO watch_history (user_id, video_id, progress)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, video_id)
       DO UPDATE SET progress = $3, watched_at = NOW()`,
      [req.user.id, videoId, progress]
    );

    res.json({ success: true, data: { message: 'تم التسجيل' } });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/history/:videoId ────────────────
router.delete('/:videoId', authenticate, async (req, res, next) => {
  try {
    await query(
      'DELETE FROM watch_history WHERE user_id = $1 AND video_id = $2',
      [req.user.id, req.params.videoId]
    );

    res.json({ success: true, data: { message: 'تم الحذف من السجل' } });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/history — Clear all ─────────────
router.delete('/', authenticate, async (req, res, next) => {
  try {
    await query('DELETE FROM watch_history WHERE user_id = $1', [req.user.id]);

    res.json({ success: true, data: { message: 'تم مسح السجل' } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
