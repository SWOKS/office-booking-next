import type { OpenAPIV3 } from 'openapi-types';

const schemas = '#/components/schemas/';
const id = { type: 'integer', minimum: 1, maximum: 2147483647 } as const;
const date = { type: 'string', format: 'date' } as const;
const dateTime = { type: 'string', format: 'date-time' } as const;
const time = { type: 'string', pattern: '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$', example: '13:30' } as const;
const stringList = { type: 'array', items: { type: 'string' } } as const;
const username = { type: 'string', minLength: 1 } as const;

const bearer = [{ bearerAuth: [] }];
const cookie = [{ sessionCookie: [] }];
const requiredUser = problem('Требуется действующий bearer token или сессия');
const forbidden = problem('Недостаточно прав');
const unavailable = problem('Временно недоступны PostgreSQL или Redis');
const failed = problem('Ошибка обработки запроса');
const invalid = problem('Некорректный JSON или параметры');
const invalidBody = {
  400: invalid,
  413: problem('JSON превышает допустимый размер'),
  415: problem('Неподдерживаемая кодировка или сжатие запроса'),
};
const credentialsOrigin = problem('Источник запроса не разрешён');

function schema(name: string): OpenAPIV3.ReferenceObject {
  return { $ref: schemas + name };
}

function request(name: string): OpenAPIV3.RequestBodyObject {
  return { required: true, content: { 'application/json': { schema: schema(name) } } };
}

function result(name: string, description: string, array = false): OpenAPIV3.ResponseObject {
  const shape: OpenAPIV3.SchemaObject | OpenAPIV3.ReferenceObject = array
    ? { type: 'array', items: schema(name) }
    : schema(name);
  return { description, content: { 'application/json': { schema: shape } } };
}

function problem(description: string): OpenAPIV3.ResponseObject {
  return result('Error', description);
}

function pathId(name: string): OpenAPIV3.ParameterObject {
  return { name, in: 'path', required: true, schema: id };
}

function sessionResponse(description: string, setsCookie = false): OpenAPIV3.ResponseObject {
  return {
    ...result('SessionUser', description),
    headers: {
      'Cache-Control': { schema: { type: 'string', example: 'no-store' } },
      ...(setsCookie ? {
        'Set-Cookie': {
          description: 'officebook.sid, HttpOnly, SameSite=Strict, срок не более 7 дней',
          schema: { type: 'string' },
        },
      } : {}),
    },
  };
}

export const swaggerSpec: OpenAPIV3.Document = {
  openapi: '3.0.3',
  info: {
    title: 'OfficeBook API',
    version: '1.0.0',
    description: 'Каталог переговорных, аккаунты и бронирования. После входа передайте accessToken в Authorize. '
      + 'Access JWT действует 15 минут. В том же браузере можно обновить токен через серверную сессию в Redis. '
      + 'Вход, обновление и выход принимают запросы с разрешённого Origin.',
  },
  servers: [{ url: '/', description: 'Текущий сервер OfficeBook' }],
  paths: {
    '/api/rooms': {
      get: {
        summary: 'Список доступных переговорных',
        tags: ['Переговорные'],
        responses: { 200: result('Room', 'Каталог переговорных', true), 500: failed },
      },
    },
    '/api/rooms/{id}': {
      get: {
        summary: 'Данные переговорной',
        tags: ['Переговорные'],
        parameters: [pathId('id')],
        responses: { 200: result('Room', 'Переговорная'), 404: problem('Комната не найдена'), 500: failed },
      },
    },
    '/api/auth/register': {
      post: {
        summary: 'Зарегистрировать пользователя',
        tags: ['Вход и сессия'],
        requestBody: request('RegisterInput'),
        responses: {
          201: result('User', 'Создан пользователь с ролью user'),
          ...invalidBody, 409: problem('Имя или email уже заняты'), 500: failed,
        },
      },
    },
    '/api/auth/login': {
      post: {
        summary: 'Войти и начать сессию',
        tags: ['Вход и сессия'],
        requestBody: request('LoginInput'),
        responses: {
          200: sessionResponse('Профиль и access token', true), ...invalidBody,
          401: problem('Неверное имя пользователя или пароль'), 403: credentialsOrigin,
          500: failed, 503: unavailable,
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        summary: 'Получить новый access token по сессии',
        description: 'Браузер отправляет HttpOnly-cookie автоматически. Обновление не продлевает серверную сессию.',
        tags: ['Вход и сессия'],
        security: cookie,
        responses: { 200: sessionResponse('Профиль и новый access token'), 401: requiredUser, 403: credentialsOrigin, 503: unavailable },
      },
    },
    '/api/auth/logout': {
      post: {
        summary: 'Выйти из аккаунта',
        description: 'Удаляет серверную сессию и очищает cookie. Выданный access token действует до истечения своего срока.',
        tags: ['Вход и сессия'],
        security: cookie,
        responses: { 204: { description: 'Сессия завершена' }, 403: credentialsOrigin, 503: unavailable },
      },
    },
    '/api/auth/user/{id}': {
      get: {
        summary: 'Получить свой профиль. Администратор может получить другой профиль.',
        tags: ['Пользователи'],
        security: bearer,
        parameters: [pathId('id')],
        responses: {
          200: result('User', 'Профиль'), 400: invalid, 401: requiredUser, 403: forbidden,
          404: problem('Пользователь не найден'), 500: failed, 503: unavailable,
        },
      },
    },
    '/api/users': {
      get: {
        summary: 'Список пользователей для администратора',
        tags: ['Пользователи'],
        security: bearer,
        responses: { 200: result('User', 'Пользователи', true), 401: requiredUser, 403: forbidden, 500: failed, 503: unavailable },
      },
    },
    '/api/bookings': {
      get: {
        summary: 'Список броней для администратора',
        tags: ['Брони'],
        security: bearer,
        responses: {
          200: result('Booking', 'Брони', true), 401: requiredUser, 403: forbidden, 500: failed, 503: unavailable,
        },
      },
      post: {
        summary: 'Забронировать переговорную',
        description: 'Бронь длится от 30 минут в пределах одной даты. Владелец берётся из токена. '
          + 'Соседние слоты допустимы, пересечение интервалов возвращает 409.',
        tags: ['Брони'],
        security: bearer,
        requestBody: request('BookingInput'),
        responses: {
          201: result('Booking', 'Бронь создана'), ...invalidBody, 401: requiredUser,
          404: problem('Комната недоступна'), 409: problem('Время уже занято'), 500: failed, 503: unavailable,
        },
      },
    },
    '/api/bookings/user/{userId}': {
      get: {
        summary: 'Список своих броней. Администратор может выбрать пользователя.',
        tags: ['Брони'],
        security: bearer,
        parameters: [pathId('userId')],
        responses: {
          200: result('Booking', 'Брони пользователя', true),
          400: invalid, 401: requiredUser, 403: forbidden, 500: failed, 503: unavailable,
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      sessionCookie: { type: 'apiKey', in: 'cookie', name: 'officebook.sid' },
    },
    schemas: {
      Room: {
        type: 'object',
        required: ['id', 'name', 'description', 'capacity', 'price', 'images', 'amenities', 'available', 'createdAt'],
        properties: {
          id, name: { type: 'string' }, description: { type: 'string', nullable: true },
          capacity: { type: 'integer', minimum: 1 }, price: { type: 'number', minimum: 0 },
          images: stringList, amenities: stringList, available: { type: 'boolean' }, createdAt: dateTime,
        },
      },
      User: {
        type: 'object',
        required: ['id', 'username', 'email', 'role', 'created_at'],
        properties: {
          id, username, email: { type: 'string', maxLength: 254 },
          role: { type: 'string', enum: ['user', 'admin'] }, created_at: dateTime,
        },
      },
      SessionUser: {
        allOf: [schema('User'), {
          type: 'object',
          required: ['accessToken'],
          properties: { accessToken: { type: 'string', description: 'Access JWT, действующий 15 минут' } },
        }],
      },
      LoginInput: {
        type: 'object',
        required: ['username', 'password'],
        properties: {
          username,
          password: { type: 'string', format: 'password', minLength: 1, maxLength: 1024 },
        },
      },
      RegisterInput: {
        type: 'object',
        required: ['username', 'password', 'email'],
        properties: {
          username: { ...username, maxLength: 150 },
          email: { type: 'string', minLength: 1, maxLength: 254 },
          password: { type: 'string', format: 'password', minLength: 6, maxLength: 1024 },
        },
      },
      BookingInput: {
        type: 'object',
        required: ['roomId', 'date', 'startTime', 'endTime'],
        properties: { roomId: id, date, startTime: time, endTime: time },
      },
      Booking: {
        allOf: [schema('BookingInput'), {
          type: 'object',
          required: ['id', 'userId', 'userName', 'roomName', 'status', 'createdAt'],
          properties: {
            id, userId: id, userName: username, roomName: { type: 'string' },
            status: { type: 'string', enum: ['confirmed', 'cancelled', 'pending'] }, createdAt: dateTime,
          },
        }],
      },
      Error: {
        type: 'object',
        required: ['error'],
        properties: {
          error: { type: 'string' },
          code: { type: 'string', enum: ['AUTH_REQUIRED', 'ACCESS_TOKEN_EXPIRED'] },
        },
      },
    },
  },
};
