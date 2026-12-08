import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState, type ReactNode, type SubmitEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router";
import LoginForm from "../LoginForm";
import { errorMessage, register } from "../api";
import { Feedback, LoadState } from "../components/Feedback";
import { useAuth } from "../useAuth";

function AccessLayout({ children, title, description }: { children: ReactNode; title: string; description: string }) {
  return (
    <div className="container access-page">
      <section className="access-panel">
        <div className="page-heading">
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {children}
      </section>
      <aside className="access-photo" aria-hidden="true">
        <img src="/images/rooms/room-b-1.png" alt="" />
      </aside>
    </div>
  );
}

function returnPath(value: string | null) {
  if (!value || !value.startsWith("/")) return "/rooms";
  try {
    const url = new URL(value, window.location.origin);
    if (url.origin === window.location.origin && /^\/(?:rooms(?:\/\d+)?|admin|bookings)\/?$/.test(url.pathname)) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    return "/rooms";
  }
  return "/rooms";
}

function linkTo(path: string, next: string | null) {
  return next ? `${path}?${new URLSearchParams({ next: returnPath(next) })}` : path;
}

export function LoginPage() {
  const account = useAuth();
  const [params] = useSearchParams();
  const { state } = useLocation();
  const next = params.get("next");
  const username = typeof state?.registeredUsername === "string" ? state.registeredUsername : "";

  if (account.status === "signedIn") return <Navigate to={returnPath(next)} replace />;

  return (
    <AccessLayout title="Вход" description="Войдите, чтобы забронировать переговорную или посмотреть свои брони.">
      {account.status === "checking" ? <LoadState title="Восстанавливаем вход…" loading /> : (
        <>
          {username && <Feedback kind="success">Аккаунт создан. Войдите с вашим паролем.</Feedback>}
          {account.status === "error" && <Feedback>{account.message}. Вы можете войти заново.</Feedback>}
          <LoginForm initialUsername={username} />
          <p className="form-tail">Нет аккаунта? <Link to={linkTo("/register", next)}>Зарегистрироваться</Link></p>
        </>
      )}
    </AccessLayout>
  );
}

export function RegisterPage() {
  const account = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const next = params.get("next");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const username = String(fields.get("username") || "").trim();
    const email = String(fields.get("email") || "").trim();
    const password = String(fields.get("password") || "");
    if (password !== fields.get("confirmPassword")) {
      setError("Пароли не совпадают");
      return;
    }
    setPending(true);
    setError("");

    try {
      const user = await register({ username, email, password });
      void navigate(linkTo("/login", next), { replace: true, state: { registeredUsername: user.username } });
    } catch (reason) {
      setError(errorMessage(reason, "Не удалось зарегистрироваться. Попробуйте ещё раз."));
    } finally {
      setPending(false);
    }
  }

  if (account.status === "signedIn") return <Navigate to={returnPath(next)} replace />;

  return (
    <AccessLayout title="Регистрация" description="Создайте аккаунт, чтобы бронировать переговорные.">
      <form className="stack-form" onSubmit={handleSubmit} aria-busy={pending}>
        <label className="field">
          <span>Имя пользователя</span>
          <input id="username" name="username" autoComplete="username" maxLength={150} required />
        </label>
        <label className="field">
          <span>Электронная почта</span>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={6} maxLength={1024} aria-describedby="password-hint" required />
          <small id="password-hint">Не менее 6 символов</small>
        </label>
        <label className="field">
          <span>Повторите пароль</span>
          <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" maxLength={1024} required />
        </label>
        {error && <Feedback>{error}</Feedback>}
        <button className="button button-primary" type="submit" disabled={pending}>
          {pending ? "Создаём аккаунт…" : "Создать аккаунт"} <ArrowRightIcon size={18} aria-hidden="true" />
        </button>
      </form>
      <p className="form-tail">Уже есть аккаунт? <Link to={linkTo("/login", next)}>Войти</Link></p>
    </AccessLayout>
  );
}
