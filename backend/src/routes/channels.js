const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── GET /api/channels/:handle ───────────────────
router.get('/:handle', async (req, res, next) => {
  try {
    const { handle } = req.params;

    const result = await query(
      `SELECT c.*, u.display_name, u.username
       FROM channels c
       JOIN users u ON u.id = c.user_id
       WHERE c.handle = $1`,
      [handle]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'CHANNEL_NOT_FOUND', message: 'القناة غير موجودة' },
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/channels/:handle ───────────────────
router.put('/:handle', authenticate, async (req, res, next) => {
  try {
    const { handle } = req.params;
    const { name, description, avatarUrl, bannerUrl } = req.body;

    // Check ownership
    const channel = await query(
      'SELECT id FROM channels WHERE handle = $1 AND user_id = $2',
      [handle, req.user.id]
    );

    if (channel.rows.length === 0) {
      return res.status(403).json({
        success: false,
        error: { code: 'NOT_OWNER', message: 'لست مالك هذه القناة' },
      });
    }

    const updates = [];
    const values = [];
    let i = 1;

    if (name) { updates.push(`name = $${i++}`); values.push(name); }
    if (description !== undefined) { updates.push(`description = $${i++}`); values.push(description); }
    if (avatarUrl) { updates.push(`avatar_url = $${i++}`); values.push(avatarUrl); }
    if (bannerUrl) { updates.push(`banner_url = $${i++}`); values.push(bannerUrl); }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_UPDATES', message: 'لا توجد تحديثات' },
      });
    }

    values.push(channel.rows[0].id);
    const result = await query(
      `UPDATE channels SET ${updates.join(', ')} WHERE id = $${i} RETURNING *`,
      values
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/channels/:handle/videos ────────────
router.get('/:handle/videos', async (req, res, next) => {
  try {
    const { handle } = req.params;
    const { page = 1, limit = 20, sort = 'newest' } = req.query;
    const offset = (page - 1) * limit;

    const orderBy = sort === 'popular' ? 'v.view_count DESC' : 'v.published_at DESC';

    const result = await query(
      `SELECT v.id, v.title, v.thumbnail_url, v.duration,
              v.view_count, v.published_at
       FROM videos v
       JOIN channels c ON c.id = v.channel_id
       WHERE c.handle = $1
         AND v.visibility = 'public'
         AND v.processing_status = 'ready'
       ORDER BY ${orderBy}
       LIMIT $2 OFFSET $3`,
      [handle, limit, offset]
    );

    const countRes = await query(
      `SELECT COUNT(*) FROM videos v
       JOIN channels c ON c.id = v.channel_id
       WHERE c.handle = $1 AND v.visibility = 'public'`,
      [handle]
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

// ─── GET /api/channels/:handle/playlists ─────────
router.get('/:handle/playlists', async (req, res, next) => {
  try {
    const { handle } = req.params;

    const result = await query(
      `SELECT p.*
       FROM playlists p
       JOIN channels c ON c.id = p.channel_id
       WHERE c.handle = $1 AND p.visibility = 'public'
       ORDER BY p.updated_at DESC`,
      [handle]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
