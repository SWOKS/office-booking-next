export type Role = 'admin' | 'user';
export type BookingStatus = 'confirmed' | 'cancelled' | 'pending';

export type User = {
  id: number;
  username: string;
  email: string;
  role: Role;
  created_at: string;
};

export type SessionUser = User & { accessToken: string };

export type Room = {
  id: number;
  name: string;
  description: string | null;
  capacity: number;
  price: number;
  images: string[];
  amenities: string[];
  available: boolean;
  createdAt: string;
};

export type BookingInput = {
  roomId: number;
  date: string;
  startTime: string;
  endTime: string;
};

export type Booking = BookingInput & {
  id: number;
  userId: number;
  userName: string;
  roomName: string;
  status: BookingStatus;
  createdAt: string;
};

export type ApiError = {
  error: string;
  code?: 'AUTH_REQUIRED' | 'ACCESS_TOKEN_EXPIRED';
};

export type LoginInput = { username: string; password: string };
export type RegisterInput = LoginInput & { email: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

export function validId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2147483647;
}

export function userId(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return;
  const id = Number(value);
  return validId(id) ? id : undefined;
}

export function isCatalog(value: unknown): value is Room[] {
  return Array.isArray(value) && value.every((room: unknown) =>
    isRecord(room) &&
    validId(room.id) &&
    typeof room.name === 'string' &&
    (room.description === null || typeof room.description === 'string') &&
    typeof room.capacity === 'number' &&
    typeof room.price === 'number' &&
    isStringList(room.images) &&
    isStringList(room.amenities) &&
    typeof room.available === 'boolean' &&
    typeof room.createdAt === 'string',
  );
}

export function readLogin(value: unknown): LoginInput | undefined {
  if (!isRecord(value)) return;
  const { username, password } = value;
  if (typeof username !== 'string' || !username.trim() ||
      typeof password !== 'string' || !password || password.length > 1024) return;
  return { username: username.trim(), password };
}

export function readRegistration(value: unknown): RegisterInput | undefined {
  if (!isRecord(value)) return;
  const login = readLogin(value);
  if (!login || login.username.length > 150 || login.password.length < 6 ||
      typeof value.email !== 'string' || !value.email.trim() || value.email.trim().length > 254) return;
  return { ...login, email: value.email.trim() };
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isTime(value: unknown): value is string {
  return typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function readBooking(value: unknown): BookingInput | undefined {
  if (!isRecord(value)) return;
  const { roomId, date, startTime, endTime } = value;
  if (!validId(roomId) || !isDate(date) || !isTime(startTime) || !isTime(endTime)) return;
  return { roomId, date, startTime, endTime };
}

export function bookingMinutes(booking: BookingInput): number {
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  return toMinutes(booking.endTime) - toMinutes(booking.startTime);
}
