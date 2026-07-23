const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── POST /api/subscriptions ─────────────────────
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { channelId } = req.body;

    if (!channelId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_CHANNEL', message: 'معرف القناة مطلوب' },
      });
    }

    // Check channel exists
    const channel = await query('SELECT id FROM channels WHERE id = $1', [channelId]);
    if (channel.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'CHANNEL_NOT_FOUND', message: 'القناة غير موجودة' },
      });
    }

    // Can't subscribe to own channel
    const ownChannel = await query(
      'SELECT id FROM channels WHERE id = $1 AND user_id = $2',
      [channelId, req.user.id]
    );
    if (ownChannel.rows.length > 0) {
      return res.status(400).json({
        success: false,
        error: { code: 'SELF_SUBSCRIBE', message: 'لا يمكن الاشتراك بقناتك' },
      });
    }

    // Check if already subscribed
    const existing = await query(
      'SELECT id FROM subscriptions WHERE subscriber_id = $1 AND channel_id = $2',
      [req.user.id, channelId]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        success: false,
        error: { code: 'ALREADY_SUBSCRIBED', message: 'أنت مشترك بالفعل' },
      });
    }

    await query(
      'INSERT INTO subscriptions (subscriber_id, channel_id) VALUES ($1, $2)',
      [req.user.id, channelId]
    );

    // Update subscriber count
    await query(
      'UPDATE channels SET subscriber_count = subscriber_count + 1 WHERE id = $1',
      [channelId]
    );

    res.status(201).json({ success: true, data: { message: 'تم الاشتراك' } });
  } catch (err) {
    next(err);
  }
});

// ─── DELETE /api/subscriptions/:channelId ────────
router.delete('/:channelId', authenticate, async (req, res, next) => {
  try {
    const { channelId } = req.params;

    const result = await query(
      'DELETE FROM subscriptions WHERE subscriber_id = $1 AND channel_id = $2 RETURNING id',
      [req.user.id, channelId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_SUBSCRIBED', message: 'لست مشتركًا بهذه القناة' },
      });
    }

    await query(
      'UPDATE channels SET subscriber_count = GREATEST(subscriber_count - 1, 0) WHERE id = $1',
      [channelId]
    );

    res.json({ success: true, data: { message: 'تم إلغاء الاشتراك' } });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/subscriptions/me ───────────────────
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT s.*, c.name AS channel_name, c.handle AS channel_handle,
              c.avatar_url AS channel_avatar, c.subscriber_count,
              c.video_count
       FROM subscriptions s
       JOIN channels c ON c.id = s.channel_id
       WHERE s.subscriber_id = $1
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/subscriptions/status/:channelId ────
router.get('/status/:channelId', authenticate, async (req, res, next) => {
  try {
    const { channelId } = req.params;

    const result = await query(
      'SELECT id FROM subscriptions WHERE subscriber_id = $1 AND channel_id = $2',
      [req.user.id, channelId]
    );

    res.json({
      success: true,
      data: { isSubscribed: result.rows.length > 0 },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
