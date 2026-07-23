const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── GET /api/notifications ──────────────────────
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT * FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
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

// ─── GET /api/notifications/unread-count ─────────
router.get('/unread-count', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      'SELECT COUNT(*) FROM notifications WHERE user_id = $1 AND is_read = false',
      [req.user.id]
    );

    res.json({
      success: true,
      data: { unreadCount: Number(result.rows[0].count) },
    });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/notifications/:id/read ─────────────
router.put('/:id/read', authenticate, async (req, res, next) => {
  try {
    await query(
      'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );

    res.json({ success: true, data: { message: 'تم التحديث' } });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/notifications/read-all ─────────────
router.put('/read-all', authenticate, async (req, res, next) => {
  try {
    await query(
      'UPDATE notifications SET is_read = true WHERE user_id = $1',
      [req.user.id]
    );

    res.json({ success: true, data: { message: 'تم تعليم الكل كمقروء' } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
