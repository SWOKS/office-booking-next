export type User = {
  id: number;
  username: string;
  email: string;
  role: "user" | "admin";
  created_at: string;
};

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

export type Booking = {
  id: number;
  roomId: number;
  userId: number;
  userName: string;
  roomName: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  createdAt: string;
};

export type Credentials = { username: string; password: string };
export type RegistrationInput = Credentials & { email: string };
export type BookingInput = { roomId: number; date: string; startTime: string; endTime: string };

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function postJSON(body?: object): RequestInit {
  return body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : { method: "POST" };
}

export async function readError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => undefined);
  const error = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const code = typeof error.code === "string" ? error.code : undefined;
  const message = typeof error.error === "string" ? error.error : `Ошибка запроса (${response.status})`;
  return new ApiError(response.status, message, code);
}

export async function readJSON<T>(response: Response): Promise<T> {
  if (!response.ok) throw await readError(response);
  return response.json();
}

export async function getRooms(signal: AbortSignal) {
  return readJSON<Room[]>(await fetch("/api/rooms", { signal }));
}

export async function getRoom(id: string, signal: AbortSignal) {
  return readJSON<Room>(await fetch(`/api/rooms/${encodeURIComponent(id)}`, { signal }));
}

export async function register(input: RegistrationInput) {
  return readJSON<User>(await fetch("/api/auth/register", postJSON(input)));
}

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}
