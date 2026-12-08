import { json, Router } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { RedisClientType } from 'redis';
import { authorize, mountAuth } from './auth';
import type { ServerConfig } from './config';
import { type ApiError, type Booking, type Room, type User, bookingMinutes, isCatalog, readBooking, validId } from './contracts';
import {
  type BookingRow,
  type RoomRow,
  type UserRow,
  bookingColumns,
  bookingResponse,
  hasSqlState,
  pool,
  roomColumns,
  roomResponse,
  userColumns,
  userResponse,
} from './db';

const roomsCacheKey = 'officebook:api:rooms';

export function apiRouter(config: ServerConfig, redis: RedisClientType) {
  const api = Router();
  const withUser = authorize(config);
  api.use(json());
  mountAuth(api, config, redis);

  api.get<ParamsDictionary, Room[] | ApiError>('/rooms', async (_req, res) => {
    if (redis.isReady) {
      try {
        const cached = await redis.get(roomsCacheKey);
        if (cached !== null) {
          const rooms: unknown = JSON.parse(cached);
          if (isCatalog(rooms)) return res.json(rooms);
        }
      } catch {
        console.warn('Кэш каталога недоступен для чтения');
      }
    }

    try {
      const { rows } = await pool.query<RoomRow>(`SELECT ${roomColumns} FROM rooms WHERE available = true ORDER BY id`);
      const rooms = rows.map(roomResponse);
      if (redis.isReady) {
        try {
          await redis.set(roomsCacheKey, JSON.stringify(rooms), { EX: 60 });
        } catch {
          console.warn('Кэш каталога недоступен для записи');
        }
      }
      return res.json(rooms);
    } catch {
      return res.status(500).json({ error: 'Ошибка при получении комнат' });
    }
  });

  api.get<{ id: string }, Room | ApiError>('/rooms/:id', async (req, res) => {
    // Preserve the numeric prefixes accepted by the existing room links.
    const id = parseInt(req.params.id);
    if (!validId(id)) return res.status(404).json({ error: 'Комната не найдена' });
    try {
      const { rows } = await pool.query<RoomRow, [id: number]>(`SELECT ${roomColumns} FROM rooms WHERE id = $1`, [id]);
      const room = rows[0];
      return room ? res.json(roomResponse(room)) : res.status(404).json({ error: 'Комната не найдена' });
    } catch {
      return res.status(500).json({ error: 'Ошибка при получении комнаты' });
    }
  });

  api.post('/bookings', withUser<ParamsDictionary, Booking>(async (req, res, user) => {
    const booking = readBooking(req.body);
    if (!booking) return res.status(400).json({ error: 'Проверьте комнату, дату и время' });
    if (bookingMinutes(booking) < 30) return res.status(400).json({ error: 'Неверный интервал времени' });
    const { roomId, date, startTime, endTime } = booking;
    try {
      const slot = await pool.query<{ occupied: boolean }, [roomId: number, date: string, startTime: string, endTime: string]>(
        `SELECT EXISTS (
           SELECT FROM bookings
           WHERE room_id = rooms.id AND date = $2 AND status = 'confirmed'
           AND NOT (end_time <= $3::time OR start_time >= $4::time)
         ) AS occupied
         FROM rooms WHERE id = $1 AND available = TRUE`,
        [roomId, date, startTime, endTime],
      );
      if (!slot.rows[0]) return res.status(404).json({ error: 'Комната недоступна' });
      if (slot.rows[0].occupied) return res.status(409).json({ error: 'Это время уже занято' });

      // The exclusion constraint also checks bookings inserted by concurrent requests.
      const { rows } = await pool.query<BookingRow, [number, number, string, string, string, string]>(
        `INSERT INTO bookings (room_id, user_id, username, room_name, date, start_time, end_time, status, created_at)
         SELECT id, $2, $3, name, $4, $5, $6, 'confirmed', NOW()
         FROM rooms WHERE id = $1 AND available = TRUE RETURNING ${bookingColumns}`,
        [roomId, user.id, user.username, date, startTime, endTime],
      );
      const created = rows[0];
      if (!created) return res.status(404).json({ error: 'Комната недоступна' });
      return res.status(201).json(bookingResponse(created));
    } catch (error) {
      if (hasSqlState(error, '23P01')) return res.status(409).json({ error: 'Конфликт бронирований' });
      return res.status(500).json({ error: 'Ошибка при создании бронирования' });
    }
  }));

  api.get('/bookings', withUser<ParamsDictionary, Booking[]>(async (_req, res) => {
    try {
      const { rows } = await pool.query<BookingRow>(`SELECT ${bookingColumns} FROM bookings ORDER BY id DESC`);
      return res.json(rows.map(bookingResponse));
    } catch {
      return res.status(500).json({ error: 'Ошибка при получении бронирований' });
    }
  }, 'admin'));

  api.get('/bookings/user/:userId', withUser<{ userId: string }, Booking[]>(async (req, res) => {
    try {
      const { rows } = await pool.query<BookingRow, [userId: number]>(
        `SELECT ${bookingColumns} FROM bookings WHERE user_id = $1 ORDER BY id DESC`,
        [Number(req.params.userId)],
      );
      return res.json(rows.map(bookingResponse));
    } catch {
      return res.status(500).json({ error: 'Ошибка при получении бронирований' });
    }
  }, { self: 'userId' }));

  api.get('/users', withUser<ParamsDictionary, User[]>(async (_req, res) => {
    try {
      const { rows } = await pool.query<UserRow>(`SELECT ${userColumns} FROM users ORDER BY id`);
      return res.json(rows.map(userResponse));
    } catch {
      return res.status(500).json({ error: 'Ошибка при получении пользователей' });
    }
  }, 'admin'));

  api.get('/auth/user/:id', withUser<{ id: string }, User>(async (req, res) => {
    try {
      const { rows } = await pool.query<UserRow, [id: number]>(
        `SELECT ${userColumns} FROM users WHERE id = $1`,
        [Number(req.params.id)],
      );
      return rows[0] ? res.json(userResponse(rows[0])) : res.status(404).json({ error: 'Пользователь не найден' });
    } catch {
      return res.status(500).json({ error: 'Ошибка при получении пользователя' });
    }
  }, { self: 'id' }));

  api.use((_req, res) => res.status(404).json({ error: 'Маршрут API не найден' }));
  return api;
}
