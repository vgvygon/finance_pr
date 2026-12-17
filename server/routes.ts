import { Router } from 'express';
import type { FinanceService } from './service.js';

export function createRouter(service: FinanceService) {
  const router = Router();
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  router.get('/categories', (_req, res) => {
    res.json(service.categories());
  });
  router.get('/transactions', (_req, res) => {
    res.json(service.list());
  });
  router.get('/transactions/:id', (req, res) => {
    res.json(service.get(req.params.id));
  });
  router.post('/transactions', (req, res) => {
    const item = service.create(req.body);
    res
      .location('/api/transactions/' + item.id)
      .status(201)
      .json(item);
  });
  router.put('/transactions/:id', (req, res) => {
    res.json(service.update(req.params.id, req.body));
  });
  router.delete('/transactions/:id', (req, res) => {
    service.remove(req.params.id);
    res.status(204).end();
  });
  router.get('/budgets', (_req, res) => {
    res.json(service.budgets());
  });
  router.post('/budgets', (req, res) => {
    const result = service.saveBudget(req.body);
    res.status(result.created ? 201 : 200).json(result.item);
  });
  router.delete('/budgets/:id', (req, res) => {
    service.removeBudget(req.params.id);
    res.status(204).end();
  });
  return router;
}
