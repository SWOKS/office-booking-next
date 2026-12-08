import { CalendarCheckIcon } from "@phosphor-icons/react";
import { useState, type SubmitEvent } from "react";
import { Link } from "react-router";
import { ApiError, errorMessage, type BookingInput } from "./api";
import { Feedback } from "./components/Feedback";
import { displayDuration, localDate, minutesBetween, rubles } from "./format";

type BookingFormProps = {
  roomId: number;
  price: number;
  onBook: (booking: BookingInput) => Promise<unknown>;
};

export default function BookingForm({ roomId, price, onBook }: BookingFormProps) {
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const duration = minutesBetween(startTime, endTime);
  const invalidInterval = Boolean(startTime && endTime && duration < 30);
  const ready = Boolean(date && startTime && endTime && !invalidInterval);

  function update(set: (value: string) => void, value: string) {
    set(value);
    setError("");
    setSuccess(false);
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || pending) return;

    setPending(true);
    setError("");
    setSuccess(false);

    try {
      await onBook({ roomId, date, startTime, endTime });
      setSuccess(true);
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 409
        ? "Этот интервал уже занят. Выберите другое время."
        : errorMessage(reason, "Не удалось создать бронь. Попробуйте ещё раз."));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="stack-form" onSubmit={handleSubmit} aria-busy={pending}>
      <label className="field">
        <span>Дата</span>
        <input id="date" name="date" type="date" min={localDate()} value={date} onChange={(event) => update(setDate, event.target.value)} required />
      </label>
      <div className="time-fields">
        <label className="field">
          <span>Начало</span>
          <input id="startTime" name="startTime" type="time" value={startTime} onChange={(event) => update(setStartTime, event.target.value)} aria-invalid={invalidInterval || undefined} aria-describedby="interval-hint" required />
        </label>
        <label className="field">
          <span>Окончание</span>
          <input id="endTime" name="endTime" type="time" value={endTime} onChange={(event) => update(setEndTime, event.target.value)} aria-invalid={invalidInterval || undefined} aria-describedby="interval-hint" required />
        </label>
      </div>
      <p id="interval-hint" className={invalidInterval ? "field-error" : "muted"}>Минимальный интервал: 30 минут.</p>
      {duration >= 30 && (
        <p className="booking-price" role="status">
          <span>{displayDuration(duration)}</span>
          <strong>{rubles(Math.round(Math.ceil(duration / 30) * price / 2))}</strong>
        </p>
      )}
      {error && <Feedback>{error}</Feedback>}
      {success &&
        <Feedback kind="success">
          <strong>Бронь создана</strong>
          <Link to="/bookings">Посмотреть мои брони</Link>
        </Feedback>}
      <button className="button button-primary" type="submit" disabled={pending || !ready}>
        <CalendarCheckIcon size={20} aria-hidden="true" /> {pending ? "Бронируем…" : "Забронировать"}
      </button>
    </form>
  );
}
