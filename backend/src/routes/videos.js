const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const { validate, updateVideoSchema, createCommentSchema } = require('../validators');

const router = require('express').Router();

// ─── GET /api/videos — List public videos ────────
router.get('/', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, category, sort = 'newest' } = req.query;
    const offset = (page - 1) * limit;

    let orderBy = 'v.published_at DESC';
    if (sort === 'popular') orderBy = 'v.view_count DESC';
    if (sort === 'oldest') orderBy = 'v.published_at ASC';

    let whereClause = "v.visibility = 'public' AND v.processing_status = 'ready'";
    const params = [limit, offset];
    
    if (category) {
      whereClause += ' AND v.category = $3';
      params.push(category);
    }

    const result = await query(
      `SELECT 
        v.id, v.title, v.thumbnail_url, v.duration,
        v.view_count, v.category, v.published_at,
        c.id AS channel_id, c.name AS channel_name,
        c.handle AS channel_handle, c.avatar_url AS channel_avatar
      FROM videos v
      JOIN channels c ON c.id = v.channel_id
      WHERE ${whereClause}
      ORDER BY ${orderBy}
      LIMIT $1 OFFSET $2`,
      params
    );

    const countResult = await query(
      `SELECT COUNT(*) FROM videos v WHERE ${whereClause}`,
      category ? [category] : []
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: Number(countResult.rows[0].count),
        hasMore: offset + Number(limit) < Number(countResult.rows[0].count),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/videos/feed — Subscriptions feed ────
router.get('/feed', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT 
        v.id, v.title, v.thumbnail_url, v.duration,
        v.view_count, v.category, v.published_at,
        c.id AS channel_id, c.name AS channel_name,
        c.handle AS channel_handle, c.avatar_url AS channel_avatar
      FROM videos v
      JOIN channels c ON c.id = v.channel_id
      JOIN subscriptions s ON s.channel_id = c.id AND s.subscriber_id = $1
      WHERE v.visibility = 'public' AND v.processing_status = 'ready'
      ORDER BY v.published_at DESC
      LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: { page: Number(page), limit: Number(limit) },
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/videos/trending — Trending videos ────
router.get('/trending', async (req, res, next) => {
  try {
    const { limit = 20 } = req.query;
    
    const result = await query(
      `SELECT 
        v.id, v.title, v.thumbnail_url, v.duration,
        v.view_count, v.like_count, v.published_at,
        c.id AS channel_id, c.name AS channel_name,
        c.handle AS channel_handle, c.avatar_url AS channel_avatar
      FROM videos v
      JOIN channels c ON c.id = v.channel_id
      WHERE v.visibility = 'public' AND v.processing_status = 'ready'
        AND v.published_at > NOW() - INTERVAL '7 days'
      ORDER BY (v.view_count * 0.7 + v.like_count * 0.3) DESC
      LIMIT $1`,
      [limit]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/videos/:id — Single video details ──
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const result = await query(
      `SELECT 
        v.*,
        c.id AS channel_id, c.name AS channel_name,
        c.handle AS channel_handle, c.avatar_url AS channel_avatar,
        c.subscriber_count AS channel_subs
      FROM videos v
      JOIN channels c ON c.id = v.channel_id
      WHERE v.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    const video = result.rows[0];

    // Increment view count (async, don't wait)
    query('UPDATE videos SET view_count = view_count + 1 WHERE id = $1', [id])
      .catch(console.error);

    res.json({ success: true, data: video });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/videos — Init upload ──────────────
router.post('/', authenticate, validate(updateVideoSchema), async (req, res, next) => {
  try {
    const { title, description, category, tags, visibility } = req.validated;

    // Get user's channel
    const channelResult = await query(
      'SELECT id FROM channels WHERE user_id = $1',
      [req.user.id]
    );

    if (channelResult.rows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_CHANNEL', message: 'يجب إنشاء قناة أولاً' },
      });
    }

    const channelId = channelResult.rows[0].id;

    const result = await query(
      `INSERT INTO videos (channel_id, title, description, category, tags, visibility)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, processing_status, created_at`,
      [channelId, title, description, category, tags, visibility]
    );

    res.status(201).json({
      success: true,
      data: {
        ...result.rows[0],
        uploadUrl: `/api/videos/upload`,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/videos/:id — Update video ──────────
router.put('/:id', authenticate, validate(updateVideoSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = req.validated;

    // Check ownership
    const video = await query(
      `SELECT v.id FROM videos v
       JOIN channels c ON c.id = v.channel_id
       WHERE v.id = $1 AND c.user_id = $2`,
      [id, req.user.id]
    );

    if (video.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    // Build dynamic update
    const setClauses = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        const column = key.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase());
        setClauses.push(`${column} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    }

    if (setClauses.length > 0) {
      values.push(id);
      await query(
        `UPDATE videos SET ${setClauses.join(', ')} WHERE id = $${paramCount}`,
        values
      );
    }

    const updated = await query('SELECT * FROM videos WHERE id = $1', [id]);
    res.json({ success: true, data: updated.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/videos/:id ──────────────────────
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      `DELETE FROM videos v
       USING channels c
       WHERE v.id = $1 AND v.channel_id = c.id AND c.user_id = $2
       RETURNING v.id`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    res.json({ success: true, data: { message: 'تم حذف الفيديو' } });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/videos/:id/comments ────────────────
router.get('/:id/comments', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 20, sort = 'newest' } = req.query;
    const offset = (page - 1) * limit;

    const orderBy = sort === 'popular' ? 'c.like_count DESC' : 'c.created_at DESC';

    const result = await query(
      `SELECT 
        c.id, c.content, c.like_count, c.is_pinned,
        c.created_at, c.parent_id,
        u.display_name, u.username, u.avatar_url
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.video_id = $1 AND c.parent_id IS NULL
      ORDER BY c.is_pinned DESC, ${orderBy}
      LIMIT $2 OFFSET $3`,
      [id, limit, offset]
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: { page: Number(page), limit: Number(limit) },
    });
  } catch (err) {
    next(err);
  }
});

// ─── POST /api/videos/:id/comments ──────────────
router.post('/:id/comments', authenticate, validate(createCommentSchema), async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content, parentId } = req.validated;

    // Check video exists
    const video = await query('SELECT id, channel_id FROM videos WHERE id = $1', [id]);
    if (video.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    // If reply, check parent exists
    if (parentId) {
      const parent = await query('SELECT id FROM comments WHERE id = $1 AND video_id = $2', [parentId, id]);
      if (parent.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: 'COMMENT_NOT_FOUND', message: 'التعليق غير موجود' },
        });
      }
    }

    const result = await query(
      `INSERT INTO comments (video_id, user_id, parent_id, content)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, req.user.id, parentId || null, content]
    );

    // Update video comment count
    await query('UPDATE videos SET comment_count = comment_count + 1 WHERE id = $1', [id]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/videos/:id/related — Related videos ─
router.get('/:id/related', async (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Get video category
    const video = await query('SELECT category, channel_id FROM videos WHERE id = $1', [id]);
    if (video.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'VIDEO_NOT_FOUND', message: 'الفيديو غير موجود' },
      });
    }

    const result = await query(
      `SELECT 
        v.id, v.title, v.thumbnail_url, v.duration,
        v.view_count, v.published_at,
        c.name AS channel_name, c.handle AS channel_handle,
        c.avatar_url AS channel_avatar
      FROM videos v
      JOIN channels c ON c.id = v.channel_id
      WHERE v.id != $1
        AND v.visibility = 'public'
        AND v.processing_status = 'ready'
        AND (v.category = $2 OR v.channel_id = $3)
      ORDER BY v.view_count DESC
      LIMIT 15`,
      [id, video.rows[0].category, video.rows[0].channel_id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
