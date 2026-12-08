import path from 'node:path';
import dotenv from 'dotenv';
import type { PoolConfig } from 'pg';

dotenv.config({
  path: [path.resolve(__dirname, '../.env.local'), path.resolve(__dirname, '../.env')],
  quiet: true,
});

function portNumber(value: string | undefined, defaultPort: number, variable: string): number {
  const port = Number(value ?? defaultPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${variable} должен быть целым числом от 1 до 65535`);
  }
  return port;
}

export const database: PoolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: portNumber(process.env.DB_PORT, 5432, 'DB_PORT'),
  user: process.env.DB_USER || 'officebook',
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'office_booking',
  connectionTimeoutMillis: 3000,
};

export function serverConfig() {
  const host = process.env.HOST || '127.0.0.1';
  const port = portNumber(process.env.PORT, 3000, 'PORT');
  const appOrigin = new URL(process.env.APP_ORIGIN || `http://localhost:${port}`).origin;
  const frontendOrigin = new URL(process.env.FRONTEND_ORIGIN || 'http://localhost:5173').origin;
  const sessionSecret = process.env.SESSION_SECRET;
  const jwtSecret = process.env.JWT_SECRET;

  if (!sessionSecret || !jwtSecret || sessionSecret === jwtSecret) {
    throw new Error('В backend/.env.local укажите разные SESSION_SECRET и JWT_SECRET');
  }

  return {
    host,
    port,
    appOrigin,
    allowedOrigins: new Set([appOrigin, frontendOrigin]),
    redisUrl: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
    sessionSecret,
    jwtSecret,
    secureCookie: process.env.COOKIE_SECURE === undefined
      ? appOrigin.startsWith('https:') || process.env.NODE_ENV === 'production'
      : process.env.COOKIE_SECURE === 'true',
  };
}

export type ServerConfig = ReturnType<typeof serverConfig>;
