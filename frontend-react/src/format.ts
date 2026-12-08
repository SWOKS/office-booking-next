const numberFormatter = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const monthFormatter = new Intl.DateTimeFormat("ru-RU", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export function rubles(value: number) {
  return `${numberFormatter.format(value)} ₽`;
}

export function seatCount(capacity: number) {
  const units = capacity % 10;
  const tens = capacity % 100;
  const suffix = tens >= 11 && tens <= 14 ? "мест" : units === 1 ? "место" : units >= 2 && units <= 4 ? "места" : "мест";
  return `${capacity} ${suffix}`;
}

export function localDate() {
  const today = new Date();
  const day = String(today.getDate()).padStart(2, "0");
  const month = String(today.getMonth() + 1).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

export function displayDate(date: string) {
  const value = new Date(date);
  return Number.isNaN(value.getTime()) ? date : monthFormatter.format(value);
}

export function minutesBetween(start: string, end: string) {
  function minutes(value: string) {
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
  }
  return start && end ? minutes(end) - minutes(start) : 0;
}

export function displayDuration(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours > 0 ? `${hours} ч` : "", minutes > 0 ? `${minutes} мин` : ""].filter(Boolean).join(" ");
}

export function bookingStatus(status: string) {
  switch (status) {
    case "confirmed": return "Подтверждена";
    case "pending": return "Ожидает подтверждения";
    case "cancelled": return "Отменена";
    default: return status;
  }
}
