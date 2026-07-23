const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── PUT /api/comments/:id ──────────────────────
router.put('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_CONTENT', message: 'المحتوى مطلوب' },
      });
    }

    const result = await query(
      'UPDATE comments SET content = $1 WHERE id = $2 AND user_id = $3 RETURNING *',
      [content, id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'COMMENT_NOT_FOUND', message: 'التعليق غير موجود' },
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/comments/:id ────────────────────
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      'DELETE FROM comments WHERE id = $1 AND user_id = $2 RETURNING id, video_id',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'COMMENT_NOT_FOUND', message: 'التعليق غير موجود' },
      });
    }

    // Update video comment count
    if (result.rows[0].video_id) {
      await query(
        'UPDATE videos SET comment_count = GREATEST(comment_count - 1, 0) WHERE id = $1',
        [result.rows[0].video_id]
      );
    }

    res.json({ success: true, data: { message: 'تم حذف التعليق' } });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/comments/:id/replies ───────────────
router.get('/:id/replies', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT c.id, c.content, c.like_count, c.created_at,
              u.display_name, u.username, u.avatar_url
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.parent_id = $1
       ORDER BY c.created_at ASC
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

// ─── POST /api/comments/:id/replies ──────────────
router.post('/:id/replies', authenticate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_CONTENT', message: 'المحتوى مطلوب' },
      });
    }

    // Check parent comment exists
    const parent = await query('SELECT id, video_id FROM comments WHERE id = $1', [id]);
    if (parent.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'COMMENT_NOT_FOUND', message: 'التعليق غير موجود' },
      });
    }

    const result = await query(
      `INSERT INTO comments (video_id, user_id, parent_id, content)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [parent.rows[0].video_id, req.user.id, id, content]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
