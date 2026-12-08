import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import * as Tabs from "@radix-ui/react-tabs";
import { useCallback, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { errorMessage, getRooms, type Booking, type Room, type User } from "../api";
import { auth } from "../auth";
import { LoadState, RetryButton } from "../components/Feedback";
import { bookingStatus, displayDate, rubles, seatCount } from "../format";
import { useAuth } from "../useAuth";
import { useResource } from "../useResource";

type RecordColumn<T> = {
  title: string;
  render: (record: T) => ReactNode;
  numeric?: boolean;
};

const pageSize = 10;

function RecordTable<T extends { id: number }>({
  caption,
  columns,
  records,
}: {
  caption: string;
  columns: RecordColumn<T>[];
  records: T[];
}) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(records.length / pageSize);

  return (
    <div className="record-list">
      <div className="table-scroll" tabIndex={0} role="region" aria-label={caption}>
        <table className="record-table">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>{columns.map((column) => <th key={column.title} scope="col" className={column.numeric ? "numeric" : undefined}>{column.title}</th>)}</tr>
          </thead>
          <tbody>
            {records.slice(page * pageSize, (page + 1) * pageSize).map((record) => (
              <tr key={record.id}>
                {columns.map((column) => <td key={column.title} className={column.numeric ? "numeric" : undefined}>{column.render(record)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="pagination" aria-label="Страницы списка">
          <button type="button" className="icon-button" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Предыдущая страница"><CaretLeftIcon size={20} aria-hidden="true" /></button>
          <span role="status">Страница {page + 1} из {pages}</span>
          <button type="button" className="icon-button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} aria-label="Следующая страница"><CaretRightIcon size={20} aria-hidden="true" /></button>
        </nav>
      )}
    </div>
  );
}

function BookingStatus({ status }: { status: string }) {
  return <span className={status === "confirmed" ? "status status-confirmed" : "status"}>{bookingStatus(status)}</span>;
}

const roomColumn: RecordColumn<Booking> = {
  title: "Переговорная",
  render: (booking) => <Link to={`/rooms/${booking.roomId}`}>{booking.roomName}</Link>,
};

const bookingColumns: RecordColumn<Booking>[] = [
  roomColumn,
  { title: "Дата", render: (booking) => <time dateTime={booking.date}>{displayDate(booking.date)}</time>, numeric: true },
  { title: "Время", render: (booking) => `${booking.startTime}–${booking.endTime}`, numeric: true },
  { title: "Статус", render: (booking) => <BookingStatus status={booking.status} /> },
];

const allBookingColumns: RecordColumn<Booking>[] = [
  roomColumn,
  { title: "Пользователь", render: (booking) => booking.userName },
  ...bookingColumns.slice(1),
];

const userColumns: RecordColumn<User>[] = [
  { title: "Имя пользователя", render: (user) => user.username },
  { title: "Электронная почта", render: (user) => user.email },
  { title: "Роль", render: (user) => user.role === "admin" ? "Администратор" : "Пользователь" },
  { title: "Регистрация", render: (user) => displayDate(user.created_at), numeric: true },
];

const roomColumns: RecordColumn<Room>[] = [
  { title: "Переговорная", render: (room) => <Link to={`/rooms/${room.id}`}>{room.name}</Link> },
  { title: "Вместимость", render: (room) => seatCount(room.capacity), numeric: true },
  { title: "Цена в час", render: (room) => rubles(room.price), numeric: true },
];

function Records<T extends { id: number }>({
  load,
  caption,
  columns,
  empty,
  emptyAction,
}: {
  load: (signal: AbortSignal) => Promise<T[]>;
  caption: string;
  columns: RecordColumn<T>[];
  empty: string;
  emptyAction?: ReactNode;
}) {
  const { resource, retry } = useResource(load);

  if (resource.status === "loading") return <LoadState title="Загружаем записи…" loading />;
  if (resource.status === "error") {
    return <LoadState title="Не удалось загрузить список" description={errorMessage(resource.error, "Проверьте подключение и повторите запрос.")} action={<RetryButton retry={retry} />} />;
  }
  if (resource.data.length === 0) return <LoadState title={empty} action={emptyAction} />;

  return <RecordTable caption={caption} columns={columns} records={resource.data} />;
}

export function BookingsPage() {
  const account = useAuth();
  const userId = account.status === "signedIn" ? account.user.id : null;
  const mine = useCallback((signal: AbortSignal) => auth.authorized<Booking[]>(`/api/bookings/user/${userId}`, { signal }), [userId]);

  return (
    <div className="container page">
      <div className="page-heading heading-with-action">
        <h1>Мои брони</h1>
        <Link className="button button-outline" to="/rooms">Найти переговорную</Link>
      </div>
      <Records
        key={userId} load={mine} caption="Мои брони" columns={bookingColumns} empty="У вас пока нет броней"
        emptyAction={<Link className="button button-primary" to="/rooms">К каталогу</Link>}
      />
    </div>
  );
}

const allBookings = (signal: AbortSignal) => auth.authorized<Booking[]>("/api/bookings", { signal });
const allUsers = (signal: AbortSignal) => auth.authorized<User[]>("/api/users", { signal });

export function AdminPage() {
  return (
    <div className="container page">
      <div className="page-heading">
        <h1>Администрирование</h1>
        <p>Общий список броней, доступных переговорных и пользователей.</p>
      </div>
      <Tabs.Root defaultValue="bookings">
        <Tabs.List loop className="tabs-list" aria-label="Разделы администрирования">
          <Tabs.Trigger value="bookings" className="tab-trigger">Брони</Tabs.Trigger>
          <Tabs.Trigger value="rooms" className="tab-trigger">Переговорные</Tabs.Trigger>
          <Tabs.Trigger value="users" className="tab-trigger">Пользователи</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="bookings">
          <Records load={allBookings} caption="Все брони" columns={allBookingColumns} empty="Пока нет броней" />
        </Tabs.Content>
        <Tabs.Content value="rooms">
          <Records load={getRooms} caption="Доступные переговорные" columns={roomColumns} empty="Пока нет доступных переговорных" />
        </Tabs.Content>
        <Tabs.Content value="users">
          <Records load={allUsers} caption="Пользователи" columns={userColumns} empty="Пользователей пока нет" />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
