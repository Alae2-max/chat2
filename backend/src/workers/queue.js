const { Queue } = require('bullmq');

const videoQueue = new Queue('video-processing', {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: 50,
    removeOnFail: 100,
  },
});

async function addToProcessingQueue({ videoId, rawFilePath }) {
  return videoQueue.add(
    `process-video-${videoId}`,
    { videoId, rawFilePath },
    {
      jobId: videoId,
    }
  );
}

module.exports = { videoQueue, addToProcessingQueue };
