import { resolve } from 'node:path';
import { createServerApp } from './app.js';
const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1..65535');
const origins = [
  process.env.CORS_ORIGINS ?? 'http://127.0.0.1:5173,http://localhost:5173',
  process.env.PUBLIC_ORIGIN ?? process.env.RENDER_EXTERNAL_URL ?? 'http://127.0.0.1:3001',
]
  .join(',')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const { app, repository } = createServerApp({
  dbPath: resolve(process.env.DATABASE_PATH ?? 'data/fintrack.sqlite'),
  origins,
  staticDirectory: resolve('dist'),
  trustProxy: process.env.TRUST_PROXY === '1',
});
const server = app.listen(port, process.env.HOST ?? '127.0.0.1', () =>
  console.log('FinTrack server: http://' + (process.env.HOST ?? '127.0.0.1') + ':' + port),
);
function shutdown() {
  server.close(() => {
    repository.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
