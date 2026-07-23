const { Worker } = require('bullmq');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const path = require('path');
const fs = require('fs/promises');
const { query, transaction } = require('../db/pool');

// ─── Configuration ───────────────────────────────
const RESOLUTIONS = [
  { name: '360p',  width: 640,  height: 360,  crf: 28, audioBitrate: '96k',  bandwidth: 800000 },
  { name: '720p',  width: 1280, height: 720,  crf: 23, audioBitrate: '128k', bandwidth: 2800000 },
  { name: '1080p', width: 1920, height: 1080, crf: 20, audioBitrate: '192k', bandwidth: 5000000 },
];

const WORK_DIR = path.join(process.env.TUS_UPLOAD_DIR || './uploads', 'processing');

// ─── Helper: Run FFmpeg ──────────────────────────
async function runFFmpeg(cmd, timeoutMs = 600000) {
  console.log(`🎬 FFmpeg: ${cmd.substring(0, 120)}...`);
  const { stdout, stderr } = await execAsync(cmd, { timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 });
  return { stdout, stderr };
}

// ─── Helper: Get video duration ──────────────────
async function getVideoDuration(filePath) {
  try {
    const cmd = `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${filePath}"`;
    const { stdout } = await execAsync(cmd, { timeout: 30000 });
    return Math.round(parseFloat(stdout.trim()));
  } catch {
    return 0;
  }
}

// ─── Helper: Generate thumbnails ─────────────────
async function generateThumbnails(rawPath, workDir, videoId) {
  const thumbDir = path.join(workDir, 'thumbnails');
  await fs.mkdir(thumbDir, { recursive: true });

  const duration = await getVideoDuration(rawPath);
  const offsets = [
    Math.floor(duration * 0.1),
    Math.floor(duration * 0.3),
    Math.floor(duration * 0.5),
  ];

  const thumbPaths = [];

  for (let i = 0; i < offsets.length; i++) {
    const thumbPath = path.join(thumbDir, `thumb_${i + 1}.webp`);
    const cmd = [
      'ffmpeg -y',
      `-ss ${offsets[i]}`,
      `-i "${rawPath}"`,
      '-vframes 1',
      '-vf "scale=1280:720"',
      `"${thumbPath}"`,
    ].join(' ');

    try {
      await runFFmpeg(cmd, 30000);
      thumbPaths.push(thumbPath);
    } catch {
      console.warn(`⚠️  Failed to generate thumbnail ${i + 1}`);
    }
  }

  return thumbPaths;
}

// ─── Helper: Process single resolution ───────────
async function processResolution(rawPath, resDir, res, videoId) {
  await fs.mkdir(resDir, { recursive: true });

  const cmd = [
    'ffmpeg -y',
    `-i "${rawPath}"`,
    `-vf "scale=${res.width}:${res.height}:force_original_aspect_ratio=decrease,pad=${res.width}:${res.height}:(ow-iw)/2:(oh-ih)/2"`,
    `-c:v libx264 -preset veryfast -crf ${res.crf}`,
    '-pix_fmt yuv420p',
    `-c:a aac -b:a ${res.audioBitrate} -ar 44100 -ac 2`,
    '-hls_time 6',
    '-hls_list_size 0',
    '-hls_flags independent_segments',
    `-hls_segment_filename "${resDir}/segment-%04d.ts"`,
    `"${resDir}/index.m3u8"`,
  ].join(' ');

  await runFFmpeg(cmd, 600000);
}

// ─── Helper: Create master playlist ──────────────
async function createMasterPlaylist(workDir, availableResolutions) {
  let masterContent = '#EXTM3U\n#EXT-X-VERSION:3\n';

  for (const res of RESOLUTIONS) {
    if (availableResolutions.includes(res.name)) {
      const resDir = path.join(workDir, res.name);
      // Check that the playlist exists
      const indexPath = path.join(resDir, 'index.m3u8');
      try {
        await fs.access(indexPath);
        masterContent += `#EXT-X-STREAM-INF:BANDWIDTH=${res.bandwidth},RESOLUTION=${res.width}x${res.height}\n`;
        masterContent += `${res.name}/index.m3u8\n`;
      } catch {
        console.warn(`⚠️  Resolution ${res.name} index.m3u8 not found, skipping`);
      }
    }
  }

  const masterPath = path.join(workDir, 'master.m3u8');
  await fs.writeFile(masterPath, masterContent);
  return masterPath;
}

// ─── Helper: Upload files to B2 ──────────────────
async function uploadToB2(localPath, remoteKey, contentType) {
  // In production, use AWS SDK with B2 endpoint
  // For now, return local path for development
  console.log(`📤 Upload: ${localPath} → B2: ${remoteKey}`);
  return `/uploads/${remoteKey}`;
}

// ─── Update video in DB ──────────────────────────
async function updateVideoStatus(videoId, status, extra = {}) {
  const setClauses = ['processing_status = $1'];
  const values = [status];
  let i = 2;

  if (extra.hls_url) { setClauses.push(`hls_url = $${i++}`); values.push(extra.hls_url); }
  if (extra.thumbnail_url) { setClauses.push(`thumbnail_url = $${i++}`); values.push(extra.thumbnail_url); }
  if (extra.available_resolutions) { setClauses.push(`available_resolutions = $${i++}`); values.push(extra.available_resolutions); }
  if (extra.duration) { setClauses.push(`duration = $${i++}`); values.push(extra.duration); }

  if (status === 'ready') {
    setClauses.push('published_at = COALESCE(published_at, NOW())');
  }

  values.push(videoId);
  await query(
    `UPDATE videos SET ${setClauses.join(', ')} WHERE id = $${i}`,
    values
  );
}

// ─── Main processing function ────────────────────
async function processVideo(job) {
  const { videoId, rawFilePath } = job.data;
  const workDir = path.join(WORK_DIR, videoId);

  try {
    console.log(`🎬 Starting processing for video ${videoId}`);
    await job.updateProgress(5);
    await updateVideoStatus(videoId, 'processing');

    // Check raw file exists
    await fs.access(rawFilePath);

    await fs.mkdir(workDir, { recursive: true });

    // Step 1: Get duration
    const duration = await getVideoDuration(rawFilePath);
    await job.updateProgress(10);

    // Step 2: Generate thumbnails
    console.log('🖼️  Generating thumbnails...');
    const thumbPaths = await generateThumbnails(rawFilePath, workDir, videoId);
    await job.updateProgress(20);

    // Upload thumbnails
    let thumbnailUrl = null;
    if (thumbPaths.length > 0) {
      thumbnailUrl = await uploadToB2(
        thumbPaths[0],
        `thumbnails/${videoId}/thumb_1.webp`,
        'image/webp'
      );
    }

    // Step 3: Process each resolution
    const availableResolutions = [];
    const totalResSteps = RESOLUTIONS.length;

    for (let i = 0; i < RESOLUTIONS.length; i++) {
      const res = RESOLUTIONS[i];
      const resDir = path.join(workDir, res.name);

      console.log(`🎬 Processing ${res.name} (${res.width}x${res.height})...`);
      
      try {
        await processResolution(rawFilePath, resDir, res, videoId);

        // Upload HLS files
        const files = await fs.readdir(resDir);
        for (const file of files) {
          await uploadToB2(
            path.join(resDir, file),
            `hls/${videoId}/${res.name}/${file}`,
            file.endsWith('.m3u8') ? 'application/vnd.apple.mpegurl' : 'video/mp2t'
          );
        }

        availableResolutions.push(res.name);
        console.log(`✅ ${res.name} done`);
      } catch (err) {
        console.error(`❌ Failed to process ${res.name}:`, err.message);
        // Continue with other resolutions
      }

      // Update progress: 20% to 80% for resolutions
      const progress = 20 + Math.round(((i + 1) / totalResSteps) * 60);
      await job.updateProgress(progress);
    }

    if (availableResolutions.length === 0) {
      throw new Error('No resolutions could be processed');
    }

    // Step 4: Create master playlist
    const masterPath = await createMasterPlaylist(workDir, availableResolutions);
    const hlsUrl = await uploadToB2(
      masterPath,
      `hls/${videoId}/master.m3u8`,
      'application/vnd.apple.mpegurl'
    );

    await job.updateProgress(90);

    // Step 5: Update database
    await updateVideoStatus(videoId, 'ready', {
      hls_url: hlsUrl,
      thumbnail_url: thumbnailUrl,
      available_resolutions: availableResolutions,
      duration: duration,
    });

    await job.updateProgress(95);

    // Step 6: Notify subscribers (in production, via notifications service)
    console.log('🔔 Notification would be sent to subscribers');

    // Step 7: Cleanup
    console.log('🧹 Cleaning up...');
    await fs.rm(workDir, { recursive: true, force: true });
    
    // Remove raw file after successful processing
    try {
      await fs.unlink(rawFilePath);
    } catch {
      console.warn('⚠️  Could not delete raw file:', rawFilePath);
    }

    await job.updateProgress(100);
    console.log(`✅ Video ${videoId} processed successfully! [${duration}s, ${availableResolutions.join(', ')}]`);

    return {
      videoId,
      duration,
      resolutions: availableResolutions,
      thumbnailUrl,
      hlsUrl,
    };
  } catch (error) {
    console.error(`❌ Processing failed for video ${videoId}:`, error);
    await updateVideoStatus(videoId, 'failed');
    
    // Cleanup on failure
    try { await fs.rm(workDir, { recursive: true, force: true }); } catch {}
    
    throw error;
  }
}

// ─── Worker Setup ────────────────────────────────
const worker = new Worker('video-processing', processVideo, {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
  },
  concurrency: 2,
  limiter: { max: 5, duration: 60000 },
});

worker.on('completed', (job) => {
  console.log(`✅ Job ${job.id} completed`);
});

worker.on('failed', (job, err) => {
  console.error(`❌ Job ${job?.id} failed:`, err.message);
});

console.log('🎬 Video processing worker started (concurrency: 2)');

module.exports = { worker, processVideo };
