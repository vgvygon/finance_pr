import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { FinanceService, tokenHash } from './service.js';
import type { User } from './database.js';
const owner = (res: Response) => (res.locals.user as User).id;
export function createRouter(service: FinanceService, limitAuth = true) {
  const router = Router();
  router.get('/health', (_req, res) => {
    service.repo.db.prepare('SELECT 1').get();
    res.json({ status: 'ok' });
  });
  if (limitAuth)
    router.use(
      '/auth',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 30,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        message: {
          error: { code: 'RATE_LIMIT', message: 'Слишком много попыток. Попробуйте позже.' },
        },
      }),
    );
  router.post('/auth/register', async (req, res) => {
    res.status(201).json(await service.register(req.body as unknown));
  });
  router.post('/auth/login', async (req, res) => {
    res.json(await service.login(req.body as unknown));
  });
  router.use((req, res, next) => {
    res.locals.user = service.authorize(req.get('Authorization'));
    next();
  });
  router.get('/auth/me', (_req, res) => {
    res.json(res.locals.user as User);
  });
  router.delete('/auth/session', (req, res) => {
    service.repo.deleteSession(tokenHash(req.get('Authorization')!.slice(7)));
    res.status(204).end();
  });
  router.get('/categories', (_req, res) => {
    res.json(service.repo.categories());
  });
  router.get('/transactions', (req, res) => {
    res.json(service.list(owner(res), req.query));
  });
  router.get('/transactions/:id', (req, res) => {
    res.json(service.get(owner(res), String(req.params.id)));
  });
  router.post('/transactions', (req, res) => {
    const item = service.create(owner(res), req.body as unknown);
    res
      .location('/api/transactions/' + encodeURIComponent(item.id))
      .status(201)
      .json(item);
  });
  router.put('/transactions/:id', (req, res) => {
    res.json(service.update(owner(res), String(req.params.id), req.body as unknown));
  });
  router.delete('/transactions/:id', (req, res) => {
    service.remove(owner(res), String(req.params.id));
    res.status(204).end();
  });
  router.get('/budgets', (_req, res) => {
    res.json(service.repo.budgets(owner(res)));
  });
  router.post('/budgets', (req, res) => {
    const result = service.saveBudget(owner(res), req.body as unknown);
    res.status(result.created ? 201 : 200).json(result.item);
  });
  router.put('/budgets/:id', (req, res) => {
    res.json(service.saveBudget(owner(res), req.body as unknown, String(req.params.id)).item);
  });
  router.delete('/budgets/:id', (req, res) => {
    service.removeBudget(owner(res), String(req.params.id));
    res.status(204).end();
  });
  router.post('/import', (req, res) => {
    res.json(service.importLegacy(owner(res), req.body as unknown));
  });
  return router;
}
