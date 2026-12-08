import { ApiError, postJSON, readError, readJSON, type Credentials, type User } from "./api.ts";

export type AuthUser = User & { accessToken: string };

type AuthState =
  | { status: "checking" }
  | { status: "guest" }
  | { status: "signedIn"; user: AuthUser }
  | { status: "error"; message: string };

export function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== "object" || value === null) return false;
  const user = value as Record<string, unknown>;
  return (
    Number.isInteger(user.id) &&
    typeof user.username === "string" &&
    typeof user.email === "string" &&
    (user.role === "user" || user.role === "admin") &&
    typeof user.created_at === "string" &&
    typeof user.accessToken === "string" &&
    user.accessToken.length > 0
  );
}

async function readUser(response: Response): Promise<AuthUser> {
  const user = await readJSON<unknown>(response);
  if (!isAuthUser(user)) throw new ApiError(502, "Не удалось получить данные аккаунта");
  return user;
}

export function createAuthClient(request: typeof fetch = fetch) {
  let state: AuthState = { status: "checking" };
  let refresh: Promise<AuthUser | null> | null = null;
  let generation = 0;
  let ending = false;
  const listeners = new Set<() => void>();

  function publish(next: AuthState) {
    state = next;
    listeners.forEach((listen) => listen());
  }

  function renew(): Promise<AuthUser | null> {
    if (refresh) return refresh;
    const generationAtStart = generation;
    const pending = request("/api/auth/refresh", postJSON()).then(async (response) => {
      const user = response.status === 401 ? null : await readUser(response);
      if (generation !== generationAtStart) return null;
      publish(user ? { status: "signedIn", user } : { status: "guest" });
      return user;
    }).finally(() => {
      if (refresh === pending) refresh = null;
    });
    refresh = pending;
    return pending;
  }

  function requireCurrentUser(generationAtStart: number): AuthUser {
    if (ending || generation !== generationAtStart || state.status !== "signedIn") {
      throw new ApiError(401, "Войдите, чтобы продолжить");
    }
    return state.user;
  }

  return {
    subscribe(listen: () => void) {
      listeners.add(listen);
      return () => { listeners.delete(listen); };
    },
    getSnapshot: () => state,
    async restore() {
      if (ending || state.status === "signedIn") return;
      const generationAtStart = generation;
      if (state.status !== "checking") publish({ status: "checking" });
      try {
        await renew();
      } catch {
        if (generation === generationAtStart) {
          publish({ status: "error", message: "Не удалось восстановить вход" });
        }
      }
    },
    async login(input: Credentials) {
      const generationAtStart = ++generation;
      refresh = null;
      const user = await readUser(await request("/api/auth/login", postJSON(input)));
      if (generation === generationAtStart) publish({ status: "signedIn", user });
    },
    async logout() {
      if (ending) return;
      ending = true;
      generation++;
      refresh = null;
      try {
        const response = await request("/api/auth/logout", postJSON());
        if (!response.ok) throw await readError(response);
        publish({ status: "guest" });
      } finally {
        ending = false;
      }
    },
    async authorized<T>(path: string, init?: RequestInit): Promise<T> {
      const generationAtStart = generation;
      const user = requireCurrentUser(generationAtStart);
      const send = (accessToken: string) => {
        const headers = new Headers(init?.headers);
        headers.set("Authorization", `Bearer ${accessToken}`);
        return request(path, { ...init, headers });
      };

      let response = await send(user.accessToken);
      requireCurrentUser(generationAtStart);
      if (response.status === 401) {
        const error = await readError(response);
        if (error.code !== "ACCESS_TOKEN_EXPIRED") throw error;
        const current = requireCurrentUser(generationAtStart);
        if (current.accessToken === user.accessToken) await renew();
        init?.signal?.throwIfAborted();
        const renewedUser = requireCurrentUser(generationAtStart);
        response = await send(renewedUser.accessToken);
        requireCurrentUser(generationAtStart);
      }

      return readJSON<T>(response);
    },
  };
}

export const auth = createAuthClient();
