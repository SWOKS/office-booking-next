import { Pool } from 'pg';
import { database } from './config';
import type { Booking, BookingStatus, Room, User } from './contracts';

export const pool = new Pool(database);
pool.on('error', () => console.error('Соединение с PostgreSQL закрыто'));

export type UserRow = Omit<User, 'created_at'> & { created_at: Date };
export type UserCredentialsRow = UserRow & { password: string };
export type RoomRow = Omit<Room, 'createdAt' | 'price'> & { price: string; created_at: Date };
export type BookingRow = {
  id: number;
  room_id: number;
  user_id: number;
  username: string;
  room_name: string;
  date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  created_at: Date;
};

export const userColumns = 'id, username, email, role, created_at';
export const roomColumns = 'id, name, description, capacity, price, images, amenities, available, created_at';
export const bookingColumns = `id, room_id, user_id, username, room_name, to_char(date, 'YYYY-MM-DD') AS date,
  start_time, end_time, status, created_at`;

export function userResponse({id, username, email, role, created_at}: UserRow): User {
  return { id, username, email, role, created_at: created_at.toISOString() };
}

export function roomResponse({created_at, price, ...room}: RoomRow): Room {
  return { ...room, price: Number(price), createdAt: created_at.toISOString() };
}

export function bookingResponse(row: BookingRow): Booking {
  return {
    id: row.id,
    roomId: row.room_id,
    userId: row.user_id,
    userName: row.username,
    roomName: row.room_name,
    date: row.date,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export function hasSqlState(error: unknown, state: string): boolean {
  return !!error && typeof error === 'object' && 'code' in error && error.code === state;
}

export function requireRow<T>(rows: T[]): T {
  const row = rows[0];
  if (!row) throw new Error('PostgreSQL не вернул созданную запись');
  return row;
}
