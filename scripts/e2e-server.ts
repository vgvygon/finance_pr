import { resolve } from 'node:path';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createServerApp } from '../server/app.js';
// Every run owns a new database; production DATABASE_PATH is intentionally ignored.
mkdirSync('test-results', { recursive: true });
const folder = mkdtempSync(resolve('test-results/api-e2e-'));
const { app, repository } = createServerApp({
  dbPath: resolve(folder, 'test.sqlite'),
  origins: ['http://127.0.0.1:3011'],
  staticDirectory: resolve('dist'),
  limitAuth: false,
});
const server = app.listen(3011, '127.0.0.1');
function close() {
  server.close(() => {
    repository.close();
    process.exit(0);
  });
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
