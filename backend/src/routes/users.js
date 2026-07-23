const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── GET /api/users/me ───────────────────────────
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const userRes = await query(
      `SELECT u.id, u.email, u.username, u.display_name, u.avatar_url,
              u.banner_url, u.description, u.created_at,
              c.id AS channel_id, c.name AS channel_name,
              c.handle AS channel_handle, c.avatar_url AS channel_avatar,
              c.subscriber_count,
              (SELECT COUNT(*) FROM subscriptions WHERE channel_id = c.id AND subscriber_id = $1) AS is_subscribed
       FROM users u
       LEFT JOIN channels c ON c.user_id = u.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    res.json({ success: true, data: userRes.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── PUT /api/users/me ───────────────────────────
router.put('/me', authenticate, async (req, res, next) => {
  try {
    const { displayName, description, avatarUrl, bannerUrl } = req.body;
    
    const updates = [];
    const values = [];
    let i = 1;

    if (displayName) { updates.push(`display_name = $${i++}`); values.push(displayName); }
    if (description !== undefined) { updates.push(`description = $${i++}`); values.push(description); }
    if (avatarUrl) { updates.push(`avatar_url = $${i++}`); values.push(avatarUrl); }
    if (bannerUrl) { updates.push(`banner_url = $${i++}`); values.push(bannerUrl); }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'NO_UPDATES', message: 'لا توجد تحديثات' },
      });
    }

    values.push(req.user.id);
    const result = await query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${i}
       RETURNING id, email, username, display_name, avatar_url, banner_url, description`,
      values
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/users/:username ────────────────────
router.get('/:username', async (req, res, next) => {
  try {
    const { username } = req.params;
    
    const result = await query(
      `SELECT u.id, u.username, u.display_name, u.avatar_url,
              u.banner_url, u.description, u.created_at,
              c.id AS channel_id, c.name AS channel_name,
              c.handle AS channel_handle, c.avatar_url AS channel_avatar,
              c.subscriber_count, c.video_count
       FROM users u
       LEFT JOIN channels c ON c.user_id = u.id
       WHERE u.username = $1`,
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'المستخدم غير موجود' },
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
