import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState, type SubmitEvent } from "react";
import { errorMessage } from "./api";
import { auth } from "./auth";
import { Feedback } from "./components/Feedback";

export default function LoginForm({ initialUsername = "" }: { initialUsername?: string }) {
  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");

    try {
      await auth.login({ username: username.trim(), password });
    } catch (reason) {
      setError(errorMessage(reason, "Не удалось войти. Проверьте подключение и повторите запрос."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="stack-form" onSubmit={handleSubmit} aria-busy={pending}>
      <label className="field">
        <span>Имя пользователя</span>
        <input id="username" name="username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" maxLength={150} required />
      </label>
      <label className="field">
        <span>Пароль</span>
        <input id="password" name="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" maxLength={1024} required />
      </label>
      {error && <Feedback>{error}</Feedback>}
      <button className="button button-primary" type="submit" disabled={pending}>
        {pending ? "Входим…" : "Войти"} <ArrowRightIcon size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
