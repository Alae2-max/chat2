const { query } = require('../db/pool');

async function createNotification(videoId) {
  try {
    // Get video info
    const video = await query(
      `SELECT v.id, v.title, v.channel_id, c.name AS channel_name
       FROM videos v
       JOIN channels c ON c.id = v.channel_id
       WHERE v.id = $1`,
      [videoId]
    );

    if (video.rows.length === 0) return;

    const v = video.rows[0];

    // Get subscribers who want notifications
    const subscribers = await query(
      `SELECT subscriber_id FROM subscriptions
       WHERE channel_id = $1 AND notify = true`,
      [v.channel_id]
    );

    // Batch insert notifications
    const values = subscribers.rows.map((sub) => 
      `('${sub.subscriber_id}', 'new_video', '${v.channel_name} نشر فيديو جديد: ${v.title}', '{"video_id": "${v.id}", "channel_id": "${v.channel_id}"}')`
    );

    if (values.length > 0) {
      await query(
        `INSERT INTO notifications (user_id, type, message, data)
         VALUES ${values.join(', ')}`
      );
      console.log(`📢 Sent ${values.length} notifications for video ${videoId}`);
    }
  } catch (err) {
    console.error('❌ Error creating notifications:', err);
  }
}

module.exports = { createNotification };
