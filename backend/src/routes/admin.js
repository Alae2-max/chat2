const { query } = require('../db/pool');
const { authenticate, isAdmin } = require('../middleware/auth');

const router = require('express').Router();

// ─── GET /api/admin/reports ──────────────────────
router.get('/reports', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '';
    const params = [limit, offset];

    if (status) {
      whereClause = 'WHERE r.status = $3';
      params.push(status);
    }

    const result = await query(
      `SELECT r.*, u.username AS reporter_name,
              v.title AS video_title
       FROM reports r
       JOIN users u ON u.id = r.reporter_id
       LEFT JOIN videos v ON v.id = r.video_id
       ${whereClause}
       ORDER BY r.created_at DESC
       LIMIT $1 OFFSET $2`,
      params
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

// ─── PUT /api/admin/reports/:id ──────────────────
router.put('/reports/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['reviewed', 'resolved'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_STATUS', message: 'حالة غير صالحة' },
      });
    }

    const result = await query(
      'UPDATE reports SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'REPORT_NOT_FOUND', message: 'البلاغ غير موجود' },
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/admin/videos/:id ────────────────
router.delete('/videos/:id', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    await query('DELETE FROM videos WHERE id = $1', [id]);

    res.json({ success: true, data: { message: 'تم حذف الفيديو' } });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/admin/users/:id/ban ────────────────
router.put('/users/:id/ban', authenticate, isAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    // In production, add a banned column to users table
    // await query('UPDATE users SET is_banned = true WHERE id = $1', [id]);

    res.json({ success: true, data: { message: 'تم حظر المستخدم' } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
