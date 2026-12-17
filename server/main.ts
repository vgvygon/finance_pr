import { resolve } from 'node:path';
import { createServerApp } from './app.js';

const port = Number(process.env.PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be 1..65535');
const isRender = process.env.RENDER === 'true';
const host = isRender ? '0.0.0.0' : '127.0.0.1';
const origins = [
  process.env.CORS_ORIGINS ?? 'http://127.0.0.1:5173,http://localhost:5173',
  process.env.RENDER_EXTERNAL_URL ?? '',
]
  .flatMap((value) => value.split(','))
  .map((origin) => origin.trim())
  .filter(Boolean);

const { app, repository } = createServerApp({
  dbPath: process.env.DATABASE_PATH || './data/fintrack.sqlite',
  origins: ['http://127.0.0.1:' + port, 'http://localhost:' + port, ...origins],
  staticDirectory: resolve('dist-server/public'),
  trustProxy: isRender,
});

const server = app.listen(port, host, () =>
  console.log('FinTrack ' + (process.env.RENDER_EXTERNAL_URL || 'http://127.0.0.1:' + port) + '/'),
);

function shutdown() {
  server.close(() => repository.close());
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
