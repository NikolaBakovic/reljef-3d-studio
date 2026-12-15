import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';

const server = spawn(process.execPath, ['server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'development' },
});

const client = spawn(isWin ? 'npx.cmd' : 'npx', ['vite'], {
  stdio: 'inherit',
  shell: isWin,
  env: { ...process.env },
});

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('exit', (code) => {
  if (code !== null && code !== 0) {
    client.kill();
    process.exit(code);
  }
});

client.on('exit', (code) => {
  if (code !== null && code !== 0) {
    server.kill();
    process.exit(code);
  }
});
