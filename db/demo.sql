BEGIN;

LOCK TABLE users, rooms, bookings IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT FROM users) OR EXISTS (SELECT FROM rooms) OR EXISTS (SELECT FROM bookings) THEN
    RAISE EXCEPTION 'Демоданные можно загрузить только в пустую схему OfficeBook';
  END IF;
END $$;

-- У демонстрационных профилей нет известных паролей и административных прав.
INSERT INTO users (id, username, password, email, role) VALUES
(1, 'Демо пользователь 1', 'scrypt-v1$2a5aa0fbe7d632c069df3a3aa86254e8$5891d09d34b4d3d7371e1df5e2df8ecc45917f8902428df6421adf5cd9c04de563f5f1cfbdff28c9ef24e276f356a2559236625b4445ff564be814e13ff3851c', 'demo-1@example.test', 'user'),
(2, 'Демо пользователь 2', 'scrypt-v1$f14af5ec2fd8b0e00473dfa0ae582c8f$8283ba3d4ad8ff12703a50ec377fddaea1b778519c846f819d3e0e9630a0b820136d788fd69d04355dee9df54f944750e2444829fac1168d361b799e4468c880', 'demo-2@example.test', 'user'),
(3, 'Демо пользователь 3', 'scrypt-v1$73cd0b8ff63a554027522a0db80a4b59$1443821c4801ae1d88eb826c69a2760dba367d29be64c2c39780e21ebd621b7f44147e1531f021ec00fe1d6af6e816e4653ea7a28427900f25c8ed1f88a0648f', 'demo-3@example.test', 'user'),
(4, 'Демо пользователь 4', 'scrypt-v1$e90fda2ed58584296afa3ff1d40ae655$436a3ccb52f07afb18839907fd0603b3d349b3872baba152890621458b052d21e15dbe991183901cb20d24540a690563171cb7cf72c879b8e93e41a62f420d6d', 'demo-4@example.test', 'user'),
(5, 'Демо пользователь 5', 'scrypt-v1$3760993e6ef1f603463859cbcfc7a29d$60120e712b8b329f680bdae7a7d61491d64d7a38c9e64ee39d7d6fd98c2250384f2d61cf77e9df4257e413372ea60d0211984dcb0bfe04d89aa28198c703431f', 'demo-5@example.test', 'user'),
(6, 'Демо пользователь 6', 'scrypt-v1$bf4387829a653d2eb661ce067d5daecb$b2b1d71dacccf54c50fae74724819486f491e80c1e45706d94ee298b5e6820b43eb9d7eba061a2b4a45c3ac6ee770bb2888bea525a59a24422bab870344e7cb5', 'demo-6@example.test', 'user'),
(7, 'Демо пользователь 7', 'scrypt-v1$17dc5342462544dac21a77097d881f77$f07078f2885d6a3a9edaa69a113681604d8982001a53ef6f738d21897540d9e002724a26f15e44fa31317fe0795a828a3e0b4653e0735abac052a96d7077ebf7', 'demo-7@example.test', 'user'),
(8, 'Демо пользователь 8', 'scrypt-v1$9b7068d322ff71f09ff706c1255edb6a$b92554ad18f3b8c189df756f260f82f74a6e52f353886a2ccb6d9538707969ea759a4b263451cd2b8f926aa71695acf397a872f611b5e5970a048217805758e9', 'demo-8@example.test', 'user'),
(9, 'Демо пользователь 9', 'scrypt-v1$fe129040fed481fb2ae9dbd1cc98c48d$d59660ee41f0fd2340e7a98d1cc4cc0ee6094d8eb5be375e62aeed62493d9ea617c02fc3471699e037a47dece052dbff4ef11d90e2a5fec4ef1fb733a783b8d6', 'demo-9@example.test', 'user'),
(10, 'Демо пользователь 10', 'scrypt-v1$1222e0d5b074c4ff8d6e6c142aae75d0$d0a2d9723c3cca11d479cf3104b46815152989c24ee5dae0cda9802a902faa6d4aef8499a045092f53b95738650ce114255ea4d4274fa75868574fd3a3a97209', 'demo-10@example.test', 'user');

ALTER SEQUENCE users_id_seq RESTART WITH 11;

INSERT INTO rooms (id, name, description, capacity, price, images, amenities, available) VALUES
(1, 'Комната 1', 'Уютная переговорная для рабочих встреч и небольших презентаций', 4, 500,
 ARRAY['/images/rooms/room-a-1.png', '/images/rooms/room-a-2.png', '/images/rooms/room-a-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Проектор', 'Доска', 'Кофе-машина'], true),

(2, 'Комната 2', 'Просторная комната с экраном для презентаций и совещаний', 8, 1200,
 ARRAY['/images/rooms/room-b-1.png', '/images/rooms/room-b-2.png', '/images/rooms/room-b-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Большой экран', 'Видеоконференция', 'Доска'], true),

(3, 'Комната 3', 'Элегантный кабинет для руководящих встреч', 6, 800,
 ARRAY['/images/rooms/room-c-1.png', '/images/rooms/room-c-2.png', '/images/rooms/room-c-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Проектор', 'Мини-холодильник', 'Доска'], true),

(4, 'Комната 4', 'Компактная переговорная для индивидуальных встреч и звонков', 2, 300,
 ARRAY['/images/rooms/room-d-1.png', '/images/rooms/room-d-2.png', '/images/rooms/room-d-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Монитор', 'Удобные кресла'], true),

(5, 'Комната 5', 'Современная конференц-зала для больших презентаций', 10, 1500,
 ARRAY['/images/rooms/room-e-1.png', '/images/rooms/room-e-2.png', '/images/rooms/room-e-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', '4K проектор', 'Видеоконференция', 'Звук', 'Белая доска'], true),

(6, 'Комната 6', 'Бюджетная комната для рабочих встреч', 3, 400,
 ARRAY['/images/rooms/room-f-1.png', '/images/rooms/room-f-2.png', '/images/rooms/room-f-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Проектор'], true),

(7, 'Комната 7', 'Удобная небольшая комната для интервью и звонков', 2, 350,
 ARRAY['/images/rooms/room-a-1.png', '/images/rooms/room-a-2.png', '/images/rooms/room-a-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Монитор', 'Кондиционер'], true),

(8, 'Комната 8', 'Яркая переговорная с естественным светом', 5, 700,
 ARRAY['/images/rooms/room-b-1.png', '/images/rooms/room-b-2.png', '/images/rooms/room-b-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Телевизор', 'Чайник'], true),

(9, 'Комната 9', 'Тихая комната для фокусной работы', 1, 250,
 ARRAY['/images/rooms/room-c-1.png', '/images/rooms/room-c-2.png', '/images/rooms/room-c-3.png'],
 ARRAY['Wi-Fi', 'Стул', 'Стол', 'Удобные кресла'], true),

(10, 'Комната 10', 'Креативное пространство для мозгового штурма', 6, 850,
 ARRAY['/images/rooms/room-d-1.png', '/images/rooms/room-d-2.png', '/images/rooms/room-d-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Доска', 'Кофе-машина'], true),

(11, 'Комната 11', 'Современный хаб для небольших команд', 8, 1100,
 ARRAY['/images/rooms/room-e-1.png', '/images/rooms/room-e-2.png', '/images/rooms/room-e-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Проектор', 'Звук'], true),

(12, 'Комната 12', 'Мини-офис для конфиденциальных встреч', 3, 450,
 ARRAY['/images/rooms/room-f-1.png', '/images/rooms/room-f-2.png', '/images/rooms/room-f-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Мини-холодильник'], true),

(13, 'Комната 13', 'Просторная переговорная с возможностью видеозвонков', 12, 1600,
 ARRAY['/images/rooms/room-a-1.png', '/images/rooms/room-b-2.png', '/images/rooms/room-c-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Видеоконференция', 'Большой экран', 'Звук'], true),

(14, 'Комната 14', 'Уютный кабинет с мягкими креслами', 4, 600,
 ARRAY['/images/rooms/room-d-1.png', '/images/rooms/room-e-2.png', '/images/rooms/room-f-3.png'],
 ARRAY['Wi-Fi', 'Удобные кресла', 'Кофе-машина', 'Чайник'], true),

(15, 'Комната 15', 'Переговорная с большим столом для командной работы', 10, 1400,
 ARRAY['/images/rooms/room-a-2.png', '/images/rooms/room-b-1.png', '/images/rooms/room-c-1.png'],
 ARRAY['Wi-Fi', 'Большой экран', 'Стол', 'Стулья', 'Доска'], true),

(16, 'Комната 16', 'Небольшая переговорная в тихом уголке офиса', 3, 420,
 ARRAY['/images/rooms/room-b-3.png', '/images/rooms/room-c-2.png', '/images/rooms/room-d-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Монитор'], true),

(17, 'Комната 17', 'Комната для презентаций и обучений', 15, 2000,
 ARRAY['/images/rooms/room-e-1.png', '/images/rooms/room-e-2.png', '/images/rooms/room-e-3.png'],
 ARRAY['Wi-Fi', '4K проектор', 'Звук', 'Видеоконференция', 'Стулья'], true),

(18, 'Комната 18', 'Небольшая переговорная с экраном', 6, 750,
 ARRAY['/images/rooms/room-f-1.png', '/images/rooms/room-f-2.png', '/images/rooms/room-f-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Телевизор'], true),

(19, 'Комната 19', 'Кабинет для переговоров с руководством', 6, 900,
 ARRAY['/images/rooms/room-a-3.png', '/images/rooms/room-b-3.png', '/images/rooms/room-c-2.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Мини-холодильник', 'Доска'], true),

(20, 'Комната 20', 'Яркая и просторная для тренингов', 18, 2200,
 ARRAY['/images/rooms/room-d-1.png', '/images/rooms/room-e-2.png', '/images/rooms/room-f-1.png'],
 ARRAY['Wi-Fi', 'Проектор', 'Звук', 'Видеоконференция', 'Стулья'], true),

(21, 'Комната 21', 'Удобная переговорная рядом с коворкинг-зоной', 4, 550,
 ARRAY['/images/rooms/room-a-1.png', '/images/rooms/room-b-1.png', '/images/rooms/room-c-1.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Кофе-машина'], true),

(22, 'Комната 22', 'Тихая комната для планерок и созвонов', 5, 650,
 ARRAY['/images/rooms/room-d-2.png', '/images/rooms/room-e-3.png', '/images/rooms/room-f-2.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Монитор'], true),

(23, 'Комната 23', 'Переговорная с мягкой мебелью для неформальных встреч', 6, 780,
 ARRAY['/images/rooms/room-a-2.png', '/images/rooms/room-b-2.png', '/images/rooms/room-c-2.png'],
 ARRAY['Wi-Fi', 'Удобные кресла', 'Чайник', 'Доска'], true),

(24, 'Комната 24', 'Маленькая переговорная для быстрых встреч', 2, 320,
 ARRAY['/images/rooms/room-d-3.png', '/images/rooms/room-e-1.png', '/images/rooms/room-f-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья'], true),

(25, 'Комната 25', 'Переговорная с возможностью гибкой расстановки мебели', 9, 1300,
 ARRAY['/images/rooms/room-a-3.png', '/images/rooms/room-b-1.png', '/images/rooms/room-c-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Большой экран'], true),

(26, 'Комната 26', 'Кабинет с кондиционером и уютной атмосферой', 4, 600,
 ARRAY['/images/rooms/room-d-1.png', '/images/rooms/room-d-2.png', '/images/rooms/room-d-3.png'],
 ARRAY['Wi-Fi', 'Кондиционер', 'Стол', 'Стулья'], true),

(27, 'Комната 27', 'Большая переговорная для собраний отделов', 20, 2600,
 ARRAY['/images/rooms/room-e-1.png', '/images/rooms/room-e-2.png', '/images/rooms/room-e-3.png'],
 ARRAY['Wi-Fi', 'Проектор', 'Звук', 'Видеоконференция', 'Стулья'], true),

(28, 'Комната 28', 'Маленькая переговорная для собеседований', 2, 300,
 ARRAY['/images/rooms/room-f-1.png', '/images/rooms/room-f-2.png', '/images/rooms/room-f-3.png'],
 ARRAY['Wi-Fi', 'Стол', 'Стулья', 'Телевизор'], true),

(29, 'Комната 29', 'Креативная комната с доской и маркерами', 7, 900,
 ARRAY['/images/rooms/room-a-1.png', '/images/rooms/room-b-2.png', '/images/rooms/room-c-1.png'],
 ARRAY['Wi-Fi', 'Доска', 'Стол', 'Стулья', 'Кофе-машина'], true),

(30, 'Комната 30', 'Просторная конференц-зала с отличной видимостью', 16, 2100,
 ARRAY['/images/rooms/room-d-2.png', '/images/rooms/room-e-2.png', '/images/rooms/room-f-2.png'],
 ARRAY['Wi-Fi', 'Большой экран', 'Звук', 'Стулья', 'Проектор'], true);

-- Сброс счетчика ID для rooms
ALTER SEQUENCE rooms_id_seq RESTART WITH 31;


-- ============================================
-- 3. ВСТАВКА БРОНИРОВАНИЙ (20 штук)
-- ============================================
INSERT INTO bookings (id, room_id, user_id, username, room_name, date, start_time, end_time, status, created_at) VALUES
(1, 1, 2, 'Демо пользователь 2', 'Переговорная А', '2026-01-25', '10:00', '11:00', 'confirmed', '2026-01-22T10:00:00Z'),
(2, 1, 2, 'Демо пользователь 2', 'Переговорная А', '2026-01-22', '20:00', '23:00', 'confirmed', '2026-01-22T11:53:10.024Z'),
(3, 2, 3, 'Демо пользователь 3', 'Переговорная Б', '2026-01-22', '20:11', '23:11', 'confirmed', '2026-01-22T12:11:54.748Z'),
(4, 5, 1, 'Демо пользователь 1', 'Переговорная Д', '2026-01-23', '15:13', '19:13', 'confirmed', '2026-01-22T12:13:46.252Z'),
(5, 5, 2, 'Демо пользователь 2', 'Переговорная Д', '2026-01-22', '19:14', '20:14', 'confirmed', '2026-01-22T14:14:23.841Z'),
(6, 1, 5, 'Демо пользователь 5', 'Переговорная А', '2026-01-28', '20:57', '22:57', 'confirmed', '2026-01-22T15:59:45.967Z'),
(7, 1, 2, 'Демо пользователь 2', 'Переговорная А', '2026-01-29', '21:04', '23:04', 'confirmed', '2026-01-22T16:04:58.074Z'),
(8, 3, 2, 'Демо пользователь 2', 'Переговорная В', '2026-01-31', '13:11', '23:15', 'confirmed', '2026-01-22T16:12:06.332Z'),
(9, 4, 2, 'Демо пользователь 2', 'Переговорная Г', '2026-02-01', '20:34', '23:34', 'confirmed', '2026-01-22T16:34:48.975Z'),
(10, 2, 2, 'Демо пользователь 2', 'Переговорная Б', '2026-02-07', '06:51', '12:51', 'confirmed', '2026-01-22T16:51:31.816Z'),
(11, 2, 1, 'Демо пользователь 1', 'Переговорная Б', '2026-02-02', '02:24', '11:24', 'confirmed', '2026-01-22T17:24:44.354Z'),
(12, 1, 1, 'Демо пользователь 1', 'Переговорная А', '2026-01-29', '02:51', '04:51', 'confirmed', '2026-01-22T17:51:46.476Z'),
(13, 1, 1, 'Демо пользователь 1', 'Переговорная А', '2026-11-11', '11:52', '12:52', 'confirmed', '2026-01-22T23:53:14.986Z'),
(14, 1, 1, 'Демо пользователь 1', 'Переговорная А', '2026-02-01', '00:22', '14:22', 'confirmed', '2026-01-23T16:23:02.009Z'),
(15, 1, 1, 'Демо пользователь 1', 'Переговорная А', '2026-02-06', '04:02', '07:02', 'confirmed', '2026-01-23T20:02:56.453Z'),
(16, 1, 1, 'Демо пользователь 1', 'Переговорная А', '2026-02-08', '03:47', '07:47', 'confirmed', '2026-01-23T20:47:43.378Z'),
(17, 2, 1, 'Демо пользователь 1', 'Переговорная Б', '2026-02-01', '05:25', '06:25', 'confirmed', '2026-01-23T21:25:12.422Z'),
(18, 1, 5, 'Демо пользователь 5', 'Переговорная А', '2026-04-03', '03:16', '06:16', 'confirmed', '2026-01-23T22:16:58.948Z'),
(19, 2, 1, 'Демо пользователь 1', 'Переговорная Б', '2026-05-20', '03:41', '06:41', 'confirmed', '2026-01-23T23:41:14.987Z'),
(20, 2, 2, 'Демо пользователь 2', 'Комната 2', '2026-04-30', '15:37', '17:37', 'confirmed', '2026-01-24T08:37:58.375Z');

-- Сброс счетчика ID для bookings
ALTER SEQUENCE bookings_id_seq RESTART WITH 21;

COMMIT;
