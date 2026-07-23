require('dotenv').config();

// This is the startup script — run both API and worker
const { fork } = require('child_process');
const path = require('path');

console.log('🚀 Starting YouTube Clone...');

// Start API server
const api = fork(path.join(__dirname, 'src/index.js'), [], {
  env: process.env,
  stdio: 'inherit',
});

// Start video processing worker
const worker = fork(path.join(__dirname, 'src/workers/videoProcessor.js'), [], {
  env: process.env,
  stdio: 'inherit',
});

// Handle shutdown
process.on('SIGTERM', () => {
  console.log('Shutting down...');
  api.kill();
  worker.kill();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Shutting down...');
  api.kill();
  worker.kill();
  process.exit(0);
});
