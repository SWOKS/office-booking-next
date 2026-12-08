# OfficeBook

Веб-приложение для бронирования переговорных. Пользователь ищет комнату по вместимости, цене и оборудованию, выбирает время и просматривает свои брони. Администратор видит общие списки комнат, броней и пользователей.

## Стек

- React, TypeScript, React Router и Vite для интерфейса.
- Node.js, Express и TypeScript для REST API. Контракт описан в OpenAPI и доступен в Swagger UI.
- PostgreSQL хранит пользователей, комнаты и брони. Ограничение GiST защищает одну комнату от пересекающихся интервалов.
- Redis кеширует каталог и хранит серверные сессии. Для авторизации используются access JWT, HttpOnly cookie и хеширование паролей scrypt.

## Первый локальный запуск

Понадобятся Node.js 22.22 или новее в линейке 22, npm, PostgreSQL с расширением `btree_gist`, Redis 7.4 или новее и Bash. В `PATH` должны быть `initdb`, `pg_ctl`, `psql`, `createdb` и `redis-server`. Выполняйте команды из корня проекта.

### 1. Создайте локальную конфигурацию и базу

Следующие команды создают отдельный экземпляр PostgreSQL в `.local/postgres` и генерируют случайные значения для пароля базы, подписи сессий и JWT.

```bash
umask 077
mkdir -p .local/redis
node --input-type=module <<'JS'
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const template = readFileSync('backend/.env.example', 'utf8');
const env = template
  .replace(/^PORT=3000$/m, 'PORT=8080')
  .replace(/^APP_ORIGIN=.*$/m, 'APP_ORIGIN=http://localhost:8080')
  .replace(/^DB_PORT=5432$/m, 'DB_PORT=55433')
  .replace(/^REDIS_URL=.*$/m, 'REDIS_URL=redis://127.0.0.1:56380')
  .replace(/^(DB_PASSWORD|SESSION_SECRET|JWT_SECRET)=$/gm,
    (_, key) => `${key}=${randomBytes(32).toString('hex')}`);
writeFileSync('backend/.env.local', env, { flag: 'wx', mode: 0o600 });
JS

. backend/.env.local
initdb --encoding=UTF8 --auth=scram-sha-256 --username="$DB_USER" \
  --pwfile=<(printf '%s\n' "$DB_PASSWORD") --pgdata=.local/postgres
pg_ctl -D .local/postgres -l .local/postgres.log \
  -o "-h 127.0.0.1 -p $DB_PORT -k '$PWD/.local'" -w start
PGPASSWORD="$DB_PASSWORD" createdb -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" "$DB_NAME"
PGPASSWORD="$DB_PASSWORD" psql -X -v ON_ERROR_STOP=1 \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -f db/schema.sql -f db/demo.sql
```

Демоданные содержат 30 переговорных и примеры броней. Для входа зарегистрируйте свой аккаунт.

### 2. Запустите Redis

В отдельном терминале из корня проекта выполните:

```bash
redis-server --bind 127.0.0.1 --port 56380 --dir "$PWD/.local/redis" --appendonly yes
```

### 3. Соберите и откройте OfficeBook

```bash
npm --prefix backend ci
npm --prefix frontend-react ci
npm --prefix backend run build
npm --prefix frontend-react run build
npm --prefix backend start
```

Откройте [OfficeBook](http://localhost:8080). Выберите «Войти», затем «Зарегистрироваться». Создайте аккаунт и войдите. В каталоге выберите комнату, дату и интервал от 30 минут. Подтвердите бронь и проверьте её в разделе «Мои брони». Повторная попытка занять тот же интервал покажет, что время уже занято.

Для повторного запуска используйте прежнюю `backend/.env.local` и те же директории данных. Запустите PostgreSQL через `pg_ctl ... start` из первого шага, Redis из второго шага и `npm --prefix backend start`. Чтобы остановить PostgreSQL, выполните `pg_ctl -D .local/postgres -w stop`.

## Разработка

Если PostgreSQL и Redis уже запущены, скопируйте [шаблон](backend/.env.example) в `backend/.env.local` и заполните реквизиты подключения. Сгенерируйте отдельное значение для каждого секрета командой `openssl rand -hex 32`. При смене порта приложения укажите соответствующий адрес в `APP_ORIGIN`.

Запустите Express и Vite в двух терминалах:

```bash
npm --prefix backend run dev
. backend/.env.local
VITE_API_TARGET="http://127.0.0.1:$PORT" npm --prefix frontend-react run dev
```

Vite открывает [интерфейс разработки](http://localhost:5173) и передаёт запросы API на Express. При другом URL Vite обновите `FRONTEND_ORIGIN` в конфигурации сервера.

### Существующая база

Подключите прежнюю базу через `backend/.env.local`. Файлы `db/schema.sql` и `db/demo.sql` предназначены для пустой базы. На существующей схеме один раз выполните пакетное хеширование прежних паролей:

```bash
npm --prefix backend ci
npm --prefix backend run migrate:passwords
```

Прежний пароль остаётся действительным. Если первым произойдёт успешный вход в старый аккаунт, приложение обновит хеш при входе.

### Администратор

Зарегистрируйте аккаунт. Укажите его имя в переменной `officebook_admin` и назначьте роль в локальной базе:

```bash
. backend/.env.local
officebook_admin=your_username
PGPASSWORD="$DB_PASSWORD" psql -X -v ON_ERROR_STOP=1 \
  -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
  -v username="$officebook_admin" <<'SQL'
UPDATE users SET role = 'admin' WHERE username = :'username' RETURNING id, username, role;
SQL
```

Обновите страницу приложения. В навигации появится «Администрирование».

## API

[Swagger UI](http://localhost:8080/api-docs/) описывает запросы, ответы и ошибки. JSON-спецификация доступна по адресу [OpenAPI](http://localhost:8080/api-docs/openapi.json). В Swagger можно выполнить вход, скопировать `accessToken` из ответа в «Authorize» и вызвать защищённый маршрут.

Access JWT действует 15 минут, сессия Redis — до 7 дней. После перезагрузки страницы вход восстанавливается по cookie. При сбое Redis каталог читается из PostgreSQL. При пересечении интервалов API отвечает `409 Conflict`.

## Проверки

```bash
npm --prefix backend run typecheck
npm --prefix backend run lint
npm --prefix backend run build
npm --prefix frontend-react run typecheck
npm --prefix frontend-react run build
npm --prefix frontend-react run lint
npm --prefix frontend-react test
```
