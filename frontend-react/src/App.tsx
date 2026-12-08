import { DoorOpenIcon, SignOutIcon, UserCircleIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams } from "react-router";
import { errorMessage } from "./api";
import { auth } from "./auth";
import { Feedback, LoadState, RetryButton } from "./components/Feedback";
import { HomePage, RoomsPage } from "./pages/Catalog";
import { RoomPage } from "./pages/RoomPage";
import { LoginPage, RegisterPage } from "./pages/Access";
import { AdminPage, BookingsPage } from "./pages/Records";
import { useAuth } from "./useAuth";
import "./App.css";

function Header() {
  const account = useAuth();
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function logout() {
    setLogoutPending(true);
    setLogoutError("");
    try {
      await auth.logout();
    } catch (error) {
      setLogoutError(errorMessage(error, "Не удалось выйти. Попробуйте ещё раз."));
    } finally {
      setLogoutPending(false);
    }
  }

  return (
    <header className="site-header">
      <div className="container header-content">
        <Link className="brand" to="/" aria-label="OfficeBook, главная">
          <span className="brand-mark"><DoorOpenIcon size={22} weight="bold" aria-hidden="true" /></span>
          OfficeBook
        </Link>
        <nav className="site-nav" aria-label="Основная навигация">
          <NavLink to="/rooms">Переговорные</NavLink>
          {account.status === "signedIn" && <NavLink to="/bookings">Мои брони</NavLink>}
          {account.status === "signedIn" && account.user.role === "admin" &&
            <NavLink to="/admin">Администрирование</NavLink>}
        </nav>

        <div className="header-account">
          {account.status === "signedIn" ? (
            <>
              <span className="account-name" title={account.user.username}>
                <UserCircleIcon size={21} aria-hidden="true" /> <span>{account.user.username}</span>
              </span>
              <button type="button" className="button button-outline" onClick={logout} disabled={logoutPending}>
                <SignOutIcon size={17} aria-hidden="true" /> {logoutPending ? "Выходим…" : "Выйти"}
              </button>
            </>
          ) : account.status === "checking" ? (
            <span className="header-checking" role="status">Восстанавливаем вход…</span>
          ) : (
            <Link to="/login" className="button button-outline">Войти</Link>
          )}
        </div>
      </div>
      {logoutError && <div className="container header-feedback"><Feedback>{logoutError}</Feedback></div>}
    </header>
  );
}

function RequireUser({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const account = useAuth();
  const { pathname, search } = useLocation();

  if (account.status === "checking") {
    return <div className="container page"><LoadState title="Восстанавливаем вход…" loading /></div>;
  }
  if (account.status === "error") {
    return (
      <div className="container page">
        <LoadState title={account.message} action={<RetryButton retry={() => void auth.restore()} />} />
      </div>
    );
  }
  if (account.status === "guest") {
    const next = new URLSearchParams({ next: pathname + search });
    return <Navigate to={`/login?${next}`} replace />;
  }
  if (admin && account.user.role !== "admin") {
    return (
      <div className="container page">
        <h1>Доступ ограничен</h1>
        <p>Эта страница доступна администраторам.</p>
        <Link className="button button-primary" to="/rooms">К переговорным</Link>
      </div>
    );
  }
  return children;
}

function RoomRoute() {
  const { id } = useParams();
  return <RoomPage id={id ?? ""} key={id} />;
}

function RouteFocus() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.getElementById("content")?.focus({ preventScroll: true });
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

function NotFound() {
  return (
    <div className="container page">
      <h1>Страница не найдена</h1>
      <Link to="/rooms" className="button button-primary">К переговорным</Link>
    </div>
  );
}

export default function App() {
  useEffect(() => { void auth.restore(); }, []);

  return (
    <>
      <a className="skip-link" href="#content">Перейти к содержимому</a>
      <Header />
      <RouteFocus />
      <main id="content" className="site-content" tabIndex={-1}>
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/rooms/:id" element={<RoomRoute />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/bookings" element={<RequireUser><BookingsPage /></RequireUser>} />
          <Route path="/admin" element={<RequireUser admin><AdminPage /></RequireUser>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}
