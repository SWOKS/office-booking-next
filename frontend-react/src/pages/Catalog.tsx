import { ArrowRightIcon, MagnifyingGlassIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { Link, useNavigate, useSearchParams } from "react-router";
import type { SubmitEvent } from "react";
import { errorMessage, getRooms, type Room } from "../api";
import { LoadState, RetryButton } from "../components/Feedback";
import { rubles, seatCount } from "../format";
import { useResource } from "../useResource";

const capacityGroups = [
  { value: "2-4", label: "2–4", matches: (capacity: number) => capacity >= 2 && capacity <= 4 },
  { value: "6-8", label: "6–8", matches: (capacity: number) => capacity >= 6 && capacity <= 8 },
  { value: "10+", label: "10+", matches: (capacity: number) => capacity >= 10 },
];

function RoomCard({ room }: { room: Room }) {
  return (
    <article className="room-card">
      <Link to={`/rooms/${room.id}`} aria-label={`Подробнее: ${room.name}`}>
        {room.images[0] &&
          <div className="room-thumb">
            <img src={room.images[0]} alt="" loading="lazy" decoding="async" />
          </div>}
        <div className="room-summary">
          <h3>{room.name}</h3>
          <p className="room-seats"><UsersThreeIcon size={19} aria-hidden="true" /> {seatCount(room.capacity)}</p>
          <div className="room-card-bottom">
            <span><strong>{rubles(room.price)}</strong> <span className="muted">/ час</span></span>
            <span className="room-card-arrow" aria-hidden="true"><ArrowRightIcon size={18} weight="bold" /></span>
          </div>
        </div>
      </Link>
    </article>
  );
}

function RoomGrid({ rooms }: { rooms: Room[] }) {
  return (
    <div className="room-grid">
      {rooms.map((room) => <RoomCard key={room.id} room={room} />)}
    </div>
  );
}

export function HomePage() {
  const load = useResource(getRooms);
  const navigate = useNavigate();

  function findRooms(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = String(new FormData(event.currentTarget).get("q") || "").trim();
    void navigate(search ? `/rooms?${new URLSearchParams({ q: search })}` : "/rooms");
  }

  return (
    <>
      <section className="hero">
        <div className="container hero-layout">
          <div className="hero-copy">
            <h1>Переговорная<br className="desktop-break" /> для встречи</h1>
            <p>Найдите комнату по вместимости и оборудованию. Выберите удобное время и забронируйте её онлайн.</p>
            <form className="hero-search" role="search" onSubmit={findRooms}>
              <label className="search-control">
                <MagnifyingGlassIcon size={20} aria-hidden="true" />
                <span className="visually-hidden">Поиск переговорной</span>
                <input type="search" name="q" placeholder="Например, Комната 1" />
              </label>
              <button className="button button-primary" type="submit">Найти <ArrowRightIcon size={19} aria-hidden="true" /></button>
            </form>
          </div>
          <div className="hero-photo">
            <img src="/images/slide-2.png" alt="Переговорная за стеклянной перегородкой" fetchPriority="high" width={1400} height={729} />
          </div>
        </div>
      </section>
      <section className="featured">
        <div className="container">
          <div className="section-heading">
            <h2>Доступные переговорные</h2>
            <Link className="text-link" to="/rooms">Весь каталог <ArrowRightIcon size={18} aria-hidden="true" /></Link>
          </div>
          {load.resource.status === "loading" && <LoadState title="Загружаем переговорные…" loading />}
          {load.resource.status === "error" &&
            <LoadState title="Каталог временно недоступен" description={errorMessage(load.resource.error, "Проверьте подключение и повторите запрос.")} action={<RetryButton retry={load.retry} />} />}
          {load.resource.status === "ready" && (load.resource.data.length > 0
            ? <RoomGrid rooms={load.resource.data.slice(0, 3)} />
            : <LoadState title="Пока нет доступных переговорных" />)}
        </div>
      </section>
    </>
  );
}

function matchesSearch(room: Room, text: string) {
  const searchable = [room.name, room.description || "", ...room.amenities].join(" ").toLocaleLowerCase("ru");
  return searchable.includes(text.trim().toLocaleLowerCase("ru"));
}

function Catalog({ rooms }: { rooms: Room[] }) {
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const sort = params.get("sort") ?? "";
  const maxPrice = Math.max(0, ...rooms.map((room) => room.price));
  const priceFilter = params.get("price");
  const priceValue = priceFilter === null ? maxPrice : Number(priceFilter);
  const selectedGroups = capacityGroups.filter((group) => params.getAll("capacity").includes(group.value));

  function changeFilter(name: string, value: string) {
    const updated = new URLSearchParams(params);
    if (value) updated.set(name, value);
    else updated.delete(name);
    setParams(updated, { replace: true });
  }

  function toggleGroup(group: string) {
    const updated = new URLSearchParams(params);
    if (updated.getAll("capacity").includes(group)) updated.delete("capacity", group);
    else updated.append("capacity", group);
    setParams(updated, { replace: true });
  }

  const filtered = rooms.filter((room) => (
    matchesSearch(room, query) &&
    (!Number.isFinite(priceValue) || priceValue < 0 || room.price <= priceValue) &&
    (selectedGroups.length === 0 || selectedGroups.some((group) => group.matches(room.capacity)))
  ));
  if (sort === "price-up") filtered.sort((a, b) => a.price - b.price);
  if (sort === "price-down") filtered.sort((a, b) => b.price - a.price);

  const filtersActive = Boolean(query || priceFilter || selectedGroups.length || sort);

  function reset() {
    setParams({}, { replace: true });
  }

  const resetAction = <button className="button button-outline" type="button" onClick={reset}>Сбросить фильтры</button>;

  return (
    <>
      <div className="filters">
        <label className="field catalog-search">
          <span>Поиск</span>
          <span className="search-control">
            <MagnifyingGlassIcon size={19} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => changeFilter("q", event.target.value)} placeholder="Название или оборудование" />
          </span>
        </label>
        <fieldset className="field capacity-field">
          <legend>Вместимость, мест</legend>
          <div className="capacity-groups">
            {capacityGroups.map((group) => (
              <label className="capacity-choice" key={group.value}>
                <input type="checkbox" checked={selectedGroups.includes(group)} onChange={() => toggleGroup(group.value)} />
                <span>{group.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field price-field">
          <span>Цена до, ₽/час</span>
          <input type="number" min={0} step="any" value={priceFilter ?? ""} placeholder={String(maxPrice)} onChange={(event) => changeFilter("price", event.target.value)} />
        </label>
        <label className="field sort-field">
          <span>Сортировка</span>
          <select value={sort} onChange={(event) => changeFilter("sort", event.target.value)}>
            <option value="">По номеру</option>
            <option value="price-up">Дешевле</option>
            <option value="price-down">Дороже</option>
          </select>
        </label>
      </div>
      <div className="result-heading">
        <p role="status">Найдено: <strong>{filtered.length}</strong></p>
        {filtersActive && filtered.length > 0 && resetAction}
      </div>
      {filtered.length > 0
        ? <RoomGrid rooms={filtered} />
        : <LoadState title="Переговорные не найдены" description="Измените запрос или сбросьте фильтры." action={filtersActive && resetAction} />}
    </>
  );
}

export function RoomsPage() {
  const load = useResource(getRooms);

  return (
    <div className="container page">
      <div className="page-heading">
        <h1>Переговорные</h1>
        <p>Подберите комнату по вместимости, оборудованию и цене.</p>
      </div>
      {load.resource.status === "loading" && <LoadState title="Загружаем переговорные…" loading />}
      {load.resource.status === "error" &&
        <LoadState title="Не удалось загрузить каталог" description={errorMessage(load.resource.error, "Проверьте подключение и повторите запрос.")} action={<RetryButton retry={load.retry} />} />}
      {load.resource.status === "ready" && (load.resource.data.length > 0
        ? <Catalog rooms={load.resource.data} />
        : <LoadState title="Пока нет доступных переговорных" />)}
    </div>
  );
}
