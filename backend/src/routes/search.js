const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const { Redis } = require('ioredis');

const redis = new Redis(process.env.REDIS_URL);
const router = require('express').Router();

// ─── GET /api/search ─────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const { q, type = 'video', page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    if (!q || q.trim().length === 0) {
      return res.json({ success: true, data: [], pagination: { page: 1, limit, total: 0 } });
    }

    const searchTerm = `%${q.trim()}%`;

    if (type === 'video') {
      const result = await query(
        `SELECT v.id, v.title, v.thumbnail_url, v.duration,
                v.view_count, v.published_at,
                c.name AS channel_name, c.handle AS channel_handle,
                c.avatar_url AS channel_avatar,
                ts_rank(
                  to_tsvector('arabic', v.title || '') || to_tsvector('english', v.title || ''),
                  plainto_tsquery('arabic', $1) || plainto_tsquery('english', $1)
                ) AS relevance
         FROM videos v
         JOIN channels c ON c.id = v.channel_id
         WHERE v.visibility = 'public'
           AND v.processing_status = 'ready'
           AND (v.title ILIKE $2 OR v.description ILIKE $2 OR $1 = ANY(v.tags))
         ORDER BY relevance DESC, v.view_count DESC
         LIMIT $3 OFFSET $4`,
        [q.trim(), searchTerm, limit, offset]
      );

      const countRes = await query(
        `SELECT COUNT(*) FROM videos
         WHERE visibility = 'public' AND processing_status = 'ready'
           AND (title ILIKE $1 OR description ILIKE $1)`,
        [searchTerm]
      );

      return res.json({
        success: true,
        data: result.rows,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: Number(countRes.rows[0].count),
        },
      });
    }

    if (type === 'channel') {
      const result = await query(
        `SELECT c.id, c.name, c.handle, c.avatar_url, c.subscriber_count, c.video_count,
                c.description
         FROM channels c
         WHERE c.name ILIKE $1 OR c.handle ILIKE $1 OR c.description ILIKE $1
         ORDER BY c.subscriber_count DESC
         LIMIT $2 OFFSET $3`,
        [searchTerm, limit, offset]
      );

      return res.json({ success: true, data: result.rows });
    }

    if (type === 'playlist') {
      const result = await query(
        `SELECT p.*, c.name AS channel_name, c.handle AS channel_handle
         FROM playlists p
         JOIN channels c ON c.id = p.channel_id
         WHERE p.visibility = 'public'
           AND p.title ILIKE $1
         ORDER BY p.video_count DESC
         LIMIT $2 OFFSET $3`,
        [searchTerm, limit, offset]
      );

      return res.json({ success: true, data: result.rows });
    }

    res.status(400).json({
      success: false,
      error: { code: 'INVALID_TYPE', message: 'نوع البحث غير صالح' },
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/search/suggestions ─────────────────
router.get('/suggestions', async (req, res, next) => {
  try {
    const { q } = req.query;
    
    if (!q || q.trim().length < 2) {
      return res.json({ success: true, data: [] });
    }

    const searchTerm = `${q.trim().toLowerCase()}%`;

    // Try Redis cache first
    const cachedKey = `search:suggest:${q.trim().toLowerCase()}`;
    const cached = await redis.get(cachedKey);
    if (cached) {
      return res.json({ success: true, data: JSON.parse(cached) });
    }

    const result = await query(
      `SELECT DISTINCT title FROM videos
       WHERE visibility = 'public'
         AND LOWER(title) LIKE $1
       ORDER BY view_count DESC
       LIMIT 8`,
      [searchTerm]
    );

    const suggestions = result.rows.map((r) => r.title);

    // Cache for 1 hour
    await redis.setex(cachedKey, 3600, JSON.stringify(suggestions));

    res.json({ success: true, data: suggestions });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
