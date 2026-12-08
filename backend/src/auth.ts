import { type Request, type RequestHandler, type Response, type Router } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import session from 'express-session';
import RedisStore from 'connect-redis';
import jwt from 'jsonwebtoken';
import type { RedisClientType } from 'redis';
import type { ServerConfig } from './config';
import {
  type ApiError,
  type SessionUser,
  type User,
  readLogin,
  readRegistration,
  userId,
  validId,
} from './contracts';
import {
  type UserCredentialsRow,
  type UserRow,
  hasSqlState,
  pool,
  requireRow,
  userColumns,
  userResponse,
} from './db';
import { hashPassword, verifyPassword } from './passwords';

declare module 'express-session' {
  interface SessionData {
    userId: number;
  }
}

type Identity = Pick<User, 'id' | 'username' | 'role'>;
type AuthHandler<Path, Body> = (
  request: Request<Path, Body | ApiError, unknown>,
  response: Response<Body | ApiError>,
  user: Identity,
) => Promise<unknown>;

const cookieName = 'officebook.sid';
const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

export function authorize(config: ServerConfig) {
  return function withUser<Path extends ParamsDictionary, Body>(
    handler: AuthHandler<Path, Body>,
    access?: 'admin' | { self: keyof Path },
  ): RequestHandler<Path, Body | ApiError, unknown> {
    return async (req, res) => {
      res.set('Cache-Control', 'no-store');
      const token = /^Bearer (\S+)$/i.exec(req.get('authorization') || '')?.[1];
      if (!token) return res.status(401).json({ error: 'Нужно войти', code: 'AUTH_REQUIRED' });

      let claims: string | jwt.JwtPayload;
      try {
        claims = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
      } catch (error) {
        const code = error instanceof jwt.TokenExpiredError ? 'ACCESS_TOKEN_EXPIRED' : 'AUTH_REQUIRED';
        return res.status(401).json({ error: 'Нужно войти', code });
      }

      const id = typeof claims === 'object' ? userId(claims.sub) : undefined;
      if (!id) return res.status(401).json({ error: 'Нужно войти', code: 'AUTH_REQUIRED' });

      let user: Identity | undefined;
      try {
        const result = await pool.query<Identity, [id: number]>('SELECT id, username, role FROM users WHERE id = $1', [id]);
        user = result.rows[0];
      } catch {
        return res.status(503).json({ error: 'Не удалось проверить пользователя' });
      }

      if (!user) return res.status(401).json({ error: 'Нужно войти', code: 'AUTH_REQUIRED' });
      if (access === 'admin' && user.role !== 'admin') {
        return res.status(403).json({ error: 'Недостаточно прав' });
      }
      if (typeof access === 'object') {
        const target = userId(req.params[access.self]);
        if (!target) return res.status(400).json({ error: 'Неверный ID пользователя' });
        if (target !== user.id && user.role !== 'admin') {
          return res.status(403).json({ error: 'Недостаточно прав' });
        }
      }

      return handler(req, res, user);
    };
  };
}

export function mountAuth(router: Router, config: ServerConfig, redis: RedisClientType) {
  const cookie = {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: config.secureCookie,
    path: '/',
  };
  const authSession = session({
    name: cookieName,
    secret: config.sessionSecret,
    store: new RedisStore({
      client: redis,
      prefix: 'officebook:session:',
      disableTouch: true,
    }),
    resave: false,
    saveUninitialized: false,
    rolling: false,
    cookie: { ...cookie, maxAge: sevenDaysMs },
  });

  function sessionUser(row: UserRow): SessionUser {
    return {
      ...userResponse(row),
      accessToken: jwt.sign({}, config.jwtSecret, {
        algorithm: 'HS256',
        subject: String(row.id),
        expiresIn: '15m',
      }),
    };
  }

  const requireSession: RequestHandler<ParamsDictionary, ApiError, unknown> = (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!config.allowedOrigins.has(req.get('origin') ?? '')) {
      res.status(403).json({ error: 'Источник запроса не разрешён' });
      return;
    }
    if (!redis.isReady) {
      res.status(503).json({ error: 'Сессии временно недоступны' });
      return;
    }
    authSession(req, res, (error?: unknown) => {
      if (error) res.status(503).json({ error: 'Не удалось прочитать сессию' });
      else next();
    });
  };

  router.post<ParamsDictionary, SessionUser | ApiError, unknown>('/auth/login', requireSession, async (req, res) => {
    const input = readLogin(req.body);
    if (!input) return res.status(400).json({ error: 'Проверьте имя пользователя и пароль' });

    try {
      const { rows } = await pool.query<UserCredentialsRow, [username: string]>(
        `SELECT ${userColumns}, password FROM users WHERE username = $1`,
        [input.username],
      );
      const user = rows[0];
      if (!user) return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });

      const credentials = await verifyPassword(input.password, user.password);
      if (!credentials.valid) return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });

      if (credentials.legacy) {
        await pool.query<never, [hash: string, id: number, storedHash: string]>(
          'UPDATE users SET password = $1 WHERE id = $2 AND password = $3', [
          await hashPassword(input.password, { legacyTrim: true }), user.id, user.password,
          ],
        );
      }

      try {
        await new Promise<void>((resolve, reject) => {
          req.session.regenerate((error: unknown) => error ? reject(error) : resolve());
        });
        req.session.userId = user.id;
        await new Promise<void>((resolve, reject) => {
          req.session.save((error: unknown) => error ? reject(error) : resolve());
        });
      } catch {
        return res.status(503).json({ error: 'Не удалось сохранить сессию' });
      }

      return res.json(sessionUser(user));
    } catch {
      return res.status(500).json({ error: 'Ошибка при входе' });
    }
  });

  router.post<ParamsDictionary, SessionUser | ApiError, unknown>('/auth/refresh', requireSession, async (req, res) => {
    const id = req.session.userId;
    if (!validId(id)) return res.status(401).json({ error: 'Нужно войти' });

    try {
      const { rows } = await pool.query<UserRow, [id: number]>(`SELECT ${userColumns} FROM users WHERE id = $1`, [id]);
      const user = rows[0];
      return user ? res.json(sessionUser(user)) : res.status(401).json({ error: 'Нужно войти' });
    } catch {
      return res.status(503).json({ error: 'Не удалось восстановить вход' });
    }
  });

  router.post<ParamsDictionary, ApiError, unknown>('/auth/logout', requireSession, (req, res) => {
    req.session.destroy((error: unknown) => {
      if (error) return res.status(503).json({ error: 'Не удалось завершить сессию' });
      return res.clearCookie(cookieName, cookie).status(204).end();
    });
  });

  router.post<ParamsDictionary, User | ApiError, unknown>('/auth/register', async (req, res) => {
    const input = readRegistration(req.body);
    if (!input) return res.status(400).json({ error: 'Проверьте имя, email и пароль (от 6 символов)' });

    try {
      const existing = await pool.query<Pick<UserRow, 'id'>, [username: string, email: string]>(
        'SELECT id FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($2)',
        [input.username, input.email],
      );
      if (existing.rows.length > 0) return res.status(409).json({ error: 'Пользователь уже существует' });

      const { rows } = await pool.query<UserRow, [username: string, hash: string, email: string]>(
        `INSERT INTO users (username, password, email, role)
         VALUES ($1, $2, $3, 'user') RETURNING ${userColumns}`,
        [input.username, await hashPassword(input.password), input.email],
      );
      return res.status(201).json(userResponse(requireRow(rows)));
    } catch (error) {
      if (hasSqlState(error, '23505')) return res.status(409).json({ error: 'Пользователь уже существует' });
      return res.status(500).json({ error: 'Ошибка при регистрации' });
    }
  });
}
