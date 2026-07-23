const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const { validate, createPlaylistSchema } = require('../validators');

const router = require('express').Router();

// ─── POST /api/playlists ─────────────────────────
router.post('/', authenticate, validate(createPlaylistSchema), async (req, res, next) => {
  try {
    const { title, description, visibility } = req.validated;

    const channel = await query('SELECT id FROM channels WHERE user_id = $1', [req.user.id]);
    if (channel.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_CHANNEL', message: 'يجب إنشاء قناة أولاً' },
      });
    }

    const result = await query(
      `INSERT INTO playlists (channel_id, title, description, visibility)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [channel.rows[0].id, title, description, visibility]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/playlists/:id ──────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    const playlist = await query(
      `SELECT p.*, c.name AS channel_name, c.handle AS channel_handle
       FROM playlists p
       JOIN channels c ON c.id = p.channel_id
       WHERE p.id = $1`,
      [id]
    );

    if (playlist.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'PLAYLIST_NOT_FOUND', message: 'قائمة التشغيل غير موجودة' },
      });
    }

    // Get videos
    const videos = await query(
      `SELECT v.id, v.title, v.thumbnail_url, v.duration,
              v.view_count, v.published_at,
              c.name AS channel_name, c.handle AS channel_handle
       FROM playlist_videos pv
       JOIN videos v ON v.id = pv.video_id
       JOIN channels c ON c.id = v.channel_id
       WHERE pv.playlist_id = $1
       ORDER BY pv.position`,
      [id]
    );

    res.json({
      success: true,
      data: { ...playlist.rows[0], videos: videos.rows },
    });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/playlists/:id ──────────────────────
router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, visibility } = req.body;

    // Check ownership
    const playlist = await query(
      `SELECT p.id FROM playlists p
       JOIN channels c ON c.id = p.channel_id
       WHERE p.id = $1 AND c.user_id = $2`,
      [id, req.user.id]
    );

    if (playlist.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: { code: 'NOT_OWNER', message: 'لست مالك قائمة التشغيل' },
      });
    }

    const updates = [];
    const values = [];
    let i = 1;

    if (title) { updates.push(`title = $${i++}`); values.push(title); }
    if (description !== undefined) { updates.push(`description = $${i++}`); values.push(description); }
    if (visibility) { updates.push(`visibility = $${i++}`); values.push(visibility); }

    if (updates.length > 0) {
      values.push(id);
      await query(
        `UPDATE playlists SET ${updates.join(', ')} WHERE id = $${i}`,
        values
      );
    }

    const result = await query('SELECT * FROM playlists WHERE id = $1', [id]);
    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/playlists/:id ───────────────────
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      `DELETE FROM playlists p
       USING channels c
       WHERE p.id = $1 AND p.channel_id = c.id AND c.user_id = $2
       RETURNING p.id`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'PLAYLIST_NOT_FOUND', message: 'قائمة التشغيل غير موجودة' },
      });
    }

    res.json({ success: true, data: { message: 'تم حذف القائمة' } });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/playlists/:id/videos ──────────────
router.post('/:id/videos', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { videoId } = req.body;

    if (!videoId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_VIDEO', message: 'معرف الفيديو مطلوب' },
      });
    }

    // Check ownership
    const playlist = await query(
      `SELECT p.id FROM playlists p
       JOIN channels c ON c.id = p.channel_id
       WHERE p.id = $1 AND c.user_id = $2`,
      [id, req.user.id]
    );

    if (playlist.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: { code: 'NOT_OWNER', message: 'لست مالك قائمة التشغيل' },
      });
    }

    // Check video exists
    const video = await query('SELECT id FROM videos WHERE id = $1', [videoId]);
    if (video.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    // Get max position
    const maxPos = await query(
      'SELECT COALESCE(MAX(position), 0) + 1 AS next_pos FROM playlist_videos WHERE playlist_id = $1',
      [id]
    );

    await query(
      `INSERT INTO playlist_videos (playlist_id, video_id, position)
       VALUES ($1, $2, $3)
       ON CONFLICT (playlist_id, video_id) DO NOTHING`,
      [id, videoId, maxPos.rows[0].next_pos]
    );

    // Update count
    await query(
      'UPDATE playlists SET video_count = (SELECT COUNT(*) FROM playlist_videos WHERE playlist_id = $1) WHERE id = $1',
      [id]
    );

    res.status(201).json({ success: true, data: { message: 'تمت الإضافة' } });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/playlists/:id/videos/:videoId ───
router.delete('/:id/videos/:videoId', authenticate, async (req, res, next) => {
  try {
    const { id, videoId } = req.params;

    // Check ownership
    const playlist = await query(
      `SELECT p.id FROM playlists p
       JOIN channels c ON c.id = p.channel_id
       WHERE p.id = $1 AND c.user_id = $2`,
      [id, req.user.id]
    );

    if (playlist.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: { code: 'NOT_OWNER', message: 'لست مالك قائمة التشغيل' },
      });
    }

    await query(
      'DELETE FROM playlist_videos WHERE playlist_id = $1 AND video_id = $2',
      [id, videoId]
    );

    await query(
      'UPDATE playlists SET video_count = GREATEST(video_count - 1, 0) WHERE id = $1',
      [id]
    );

    res.json({ success: true, data: { message: 'تمت الإزالة' } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
