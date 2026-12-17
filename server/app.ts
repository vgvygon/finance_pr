import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Repository } from './database.js';
import { FinanceService } from './service.js';
import { HttpError } from './validation.js';
import { createRouter } from './routes.js';
export interface ServerOptions {
  dbPath: string;
  origins: string[];
  staticDirectory?: string;
  limitAuth?: boolean;
  trustProxy?: boolean;
}
export function createServerApp(options: ServerOptions) {
  const repository = new Repository(options.dbPath);
  const app = express();
  app.disable('x-powered-by');
  if (options.trustProxy) app.set('trust proxy', 1);
  app.use(
    helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }),
  );
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(
    '/api',
    cors({
      origin(origin, callback) {
        if (!origin || options.origins.includes(origin)) callback(null, true);
        else callback(new HttpError(403, 'CORS', 'Этот origin не разрешён.'));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  app.use(express.json());
  app.use('/api', createRouter(new FinanceService(repository), options.limitAuth));
  app.use('/api', (_req, _res, next) =>
    next(new HttpError(404, 'NOT_FOUND', 'Маршрут API не найден.')),
  );
  if (options.staticDirectory)
    app.use(
      express.static(options.staticDirectory, {
        setHeaders(res, path) {
          res.setHeader(
            'Cache-Control',
            path.endsWith('.html') ? 'no-cache' : 'public,max-age=600',
          );
        },
      }),
    );
  app.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Страница не найдена.')));
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    void _next; // Express identifies error middleware by its four-argument signature.
    if (error instanceof HttpError) {
      res.status(error.status).json({
        error: {
          code: error.code,
          message: error.message,
          ...(error.fields ? { fields: error.fields } : {}),
        },
      });
      return;
    }
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Некорректный JSON.' } });
      return;
    }
    if (typeof error === 'object' && error !== null && 'status' in error && error.status === 413) {
      res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Слишком большой запрос.' } });
      return;
    }
    console.error('Unhandled API error:', error instanceof Error ? error.name : 'Unknown error');
    res
      .status(500)
      .json({ error: { code: 'INTERNAL', message: 'Ошибка сервера. Повторите запрос позже.' } });
  };
  app.use(errorHandler);
  return { app, repository };
}
