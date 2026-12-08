import path from 'node:path';
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import { createClient } from 'redis';
import swaggerUi from 'swagger-ui-express';
import { apiRouter } from './api';
import { serverConfig } from './config';
import { pool } from './db';
import { swaggerSpec } from './swagger';

const config = serverConfig();
const redis = createClient({
  url: config.redisUrl,
  disableOfflineQueue: true,
  commandOptions: { timeout: 500, rejectInFlight: true },
  socket: {
    connectTimeout: 500,
    reconnectStrategy: (retries) => Math.min(100 * 2 ** retries, 2000),
  },
});
let redisErrorReported = false;
redis.on('ready', () => { redisErrorReported = false; });
redis.on('error', () => {
  if (redisErrorReported) return;
  redisErrorReported = true;
  console.warn('Redis недоступен. Каталог читается из PostgreSQL');
});
void redis.connect().catch(() => {});

const app = express();
app.disable('x-powered-by');
app.use(cors((req, callback) => {
  const origin = req.header('origin') ?? '';
  const credentials = config.allowedOrigins.has(origin);
  callback(null, { origin: credentials ? origin : '*', credentials });
}));

app.use('/api', apiRouter(config, redis));
app.get('/api-docs/openapi.json', (_req, res) => res.json(swaggerSpec));
const docs = swaggerUi.setup(undefined, {
  customSiteTitle: 'OfficeBook API',
  swaggerOptions: { url: '/api-docs/openapi.json', withCredentials: true },
});
app.get('/api-docs', (req, res, next) => {
  if (!req.path.endsWith('/')) return res.redirect('/api-docs/');
  return docs(req, res, next);
});
app.use('/api-docs', swaggerUi.serve);
app.use('/api-docs', (_req, res) => res.sendStatus(404));

const frontend = path.resolve(__dirname, '../../frontend-react/dist');
app.use(express.static(frontend));
app.get('/{*path}', (req, res, next) => {
  if (path.extname(req.path) || req.path.startsWith('/assets/') ||
      req.path.startsWith('/images/') || !req.accepts('html')) return next();
  res.sendFile('index.html', { root: frontend }, (error) => {
    if (error) next(error);
  });
});

const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error && typeof error === 'object' && 'status' in error ? error.status : undefined;
  if (status === 400) return res.status(400).json({ error: 'Некорректный JSON или параметры запроса' });
  if (status === 413) return res.status(413).json({ error: 'Слишком большой запрос' });
  if (status === 415) return res.status(415).json({ error: 'Неподдерживаемая кодировка или сжатие запроса' });
  if (status === 404) return res.status(404).json({ error: 'Страница или файл не найдены' });
  return res.status(500).json({ error: 'Ошибка сервера' });
};
app.use(handleError);

const server = app.listen(config.port, config.host, () => {
  console.log(`OfficeBook: ${config.appOrigin}`);
  console.log(`Swagger: ${config.appOrigin}/api-docs/`);
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(() => {
      if (redis.isOpen) redis.destroy();
      void pool.end();
    });
  });
}
