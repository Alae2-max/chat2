const { query } = require('../db/pool');
const { authenticate } = require('../middleware/auth');

const router = require('express').Router();

// ─── POST /api/likes — Toggle like/dislike ──────
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { targetType, targetId, type } = req.body;

    if (!['video', 'comment'].includes(targetType)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_TARGET', message: 'نوع الهدف غير صالح' },
      });
    }

    const videoId = targetType === 'video' ? targetId : null;
    const commentId = targetType === 'comment' ? targetId : null;

    // Check if like already exists
    const existing = await query(
      `SELECT id, type FROM likes
       WHERE user_id = $1
         AND (video_id = $2 OR comment_id = $3)`,
      [req.user.id, videoId, commentId]
    );

    if (existing.rows.length > 0) {
      const current = existing.rows[0];

      if (current.type === type) {
        // Remove like
        await query('DELETE FROM likes WHERE id = $1', [current.id]);
        
        // Update counts
        const countField = targetType === 'video' ? `${type}_count` : 'like_count';
        const tableName = targetType === 'video' ? 'videos' : 'comments';
        await query(
          `UPDATE ${tableName} SET ${countField} = GREATEST(${countField} - 1, 0) WHERE id = $2`,
          [targetId]
        );

        return res.json({
          success: true,
          data: { action: 'removed', type: current.type },
        });
      } else {
        // Change type (like ↔ dislike)
        await query('UPDATE likes SET type = $1 WHERE id = $2', [type, current.id]);

        // Update both counts
        if (targetType === 'video') {
          const oldField = current.type === 'like' ? 'like_count' : 'dislike_count';
          const newField = type === 'like' ? 'like_count' : 'dislike_count';
          await query(
            `UPDATE videos SET ${oldField} = GREATEST(${oldField} - 1, 0),
                                ${newField} = ${newField} + 1
             WHERE id = $1`,
            [targetId]
          );
        }

        return res.json({
          success: true,
          data: { action: 'changed', type },
        });
      }
    }

    // New like
    await query(
      `INSERT INTO likes (user_id, video_id, comment_id, type)
       VALUES ($1, $2, $3, $4)`,
      [req.user.id, videoId, commentId, type]
    );

    // Update count
    const countField = targetType === 'video' ? `${type}_count` : 'like_count';
    const tableName = targetType === 'video' ? 'videos' : 'comments';
    await query(
      `UPDATE ${tableName} SET ${countField} = ${countField} + 1 WHERE id = $1`,
      [targetId]
    );

    res.status(201).json({
      success: true,
      data: { action: 'added', type },
    });
  } catch (err) {
    next(err);
  }
});

// ─── GET /api/likes/status — Get like status ─────
router.get('/status', authenticate, async (req, res, next) => {
  try {
    const { videoId, commentId } = req.query;

    if (!videoId && !commentId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_TARGET', message: 'معرف الفيديو أو التعليق مطلوب' },
      });
    }

    const result = await query(
      `SELECT type FROM likes
       WHERE user_id = $1
         AND (video_id = $2 OR comment_id = $3)`,
      [req.user.id, videoId || null, commentId || null]
    );

    res.json({
      success: true,
      data: {
        liked: result.rows.length > 0 ? result.rows[0].type : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
