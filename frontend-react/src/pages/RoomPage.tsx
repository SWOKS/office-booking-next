import { ArrowLeftIcon, CheckIcon, DoorOpenIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import BookingForm from "../BookingForm";
import { ApiError, errorMessage, getRoom, postJSON, type Booking, type BookingInput, type Room } from "../api";
import { auth } from "../auth";
import { Feedback, LoadState, RetryButton } from "../components/Feedback";
import { rubles, seatCount } from "../format";
import { useAuth } from "../useAuth";
import { useResource } from "../useResource";

function Gallery({ room }: { room: Room }) {
  const [active, setActive] = useState(0);

  return (
    <div className="gallery">
      <div className="gallery-main">
        {room.images.length > 0
          ? <img src={room.images[active]} alt={`${room.name}, фото ${active + 1} из ${room.images.length}`} />
          : <p className="muted">У этой переговорной пока нет фотографий.</p>}
      </div>
      {room.images.length > 1 && (
        <div className="gallery-thumbs" aria-label="Фотографии переговорной">
          {room.images.map((image, index) => (
            <button type="button" className="gallery-thumb" key={image} aria-label={`Показать фото ${index + 1}`} aria-pressed={active === index} onClick={() => setActive(index)}>
              <img src={image} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Reserve({ room }: { room: Room }) {
  const account = useAuth();
  const { hash } = useLocation();
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (hash !== "#booking") return;
    panel.current?.scrollIntoView();
    panel.current?.focus({ preventScroll: true });
  }, [hash]);

  function book(input: BookingInput) {
    return auth.authorized<Booking>("/api/bookings", postJSON(input));
  }

  const next = new URLSearchParams({ next: `/rooms/${room.id}#booking` });

  return (
    <aside id="booking" className="reservation" ref={panel} tabIndex={-1} aria-labelledby="booking-heading">
      <h2 id="booking-heading">Забронировать</h2>
      <p className="reservation-price"><strong>{rubles(room.price)}</strong> <span className="muted">/ час</span></p>
      {!room.available ? <Feedback>Переговорная недоступна для бронирования.</Feedback>
        : account.status === "signedIn" ? <BookingForm roomId={room.id} price={room.price} onBook={book} />
          : account.status === "checking" ? <LoadState title="Восстанавливаем вход…" loading />
            : (
              <>
                <p className="muted">Войдите, чтобы выбрать дату и время встречи.</p>
                <Link className="button button-primary" to={`/login?${next}`}><DoorOpenIcon size={19} aria-hidden="true" /> Войти и забронировать</Link>
              </>
            )}
    </aside>
  );
}

function RoomDetails({ room }: { room: Room }) {
  return (
    <div className="room-layout">
      <div className="room-information">
        <h1>{room.name}</h1>
        <p className="room-seats"><UsersThreeIcon size={22} aria-hidden="true" /> {seatCount(room.capacity)}</p>
        {room.available && <Link className="text-link mobile-reserve" to="#booking">К бронированию</Link>}
        <Gallery room={room} />
        {room.description && <section className="room-section"><h2>О переговорной</h2><p>{room.description}</p></section>}
        {room.amenities.length > 0 && (
          <section className="room-section">
            <h2>Оборудование и удобства</h2>
            <ul className="amenities">
              {room.amenities.map((amenity) => <li key={amenity}><CheckIcon size={18} weight="bold" aria-hidden="true" /> {amenity}</li>)}
            </ul>
          </section>
        )}
      </div>
      <Reserve room={room} />
    </div>
  );
}

export function RoomPage({ id }: { id: string }) {
  const loadRoom = useCallback((signal: AbortSignal) => getRoom(id, signal), [id]);
  const load = useResource(loadRoom);

  return (
    <div className="container page">
      <Link to="/rooms" className="text-link back-link"><ArrowLeftIcon size={18} aria-hidden="true" /> Все переговорные</Link>
      {load.resource.status === "loading" && <LoadState title="Загружаем переговорную…" loading />}
      {load.resource.status === "ready" && <RoomDetails room={load.resource.data} />}
      {load.resource.status === "error" &&
        (load.resource.error instanceof ApiError && load.resource.error.status === 404
          ? <LoadState title="Переговорная не найдена" description="В каталоге можно выбрать другую комнату." />
          : <LoadState title="Не удалось загрузить переговорную" description={errorMessage(load.resource.error, "Проверьте подключение и повторите запрос.")} action={<RetryButton retry={load.retry} />} />)}
    </div>
  );
}
