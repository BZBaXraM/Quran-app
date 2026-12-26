# Oxu

Веб-приложение для обучения чтению Корана с азербайджанской транскрипцией. ТЗ: [SPEC.md](SPEC.md).

## Запуск целиком в Docker

Нужен только Docker.

```bash
docker compose up -d --build --wait
```

Приложение: http://localhost:3000. После изменений в коде повторите ту же команду. Остановить: `docker compose down`, данные сохраняются. Лог, в том числе письма без ключа Resend: `docker compose logs -f api`.

### С телефона по домашнему Wi-Fi

Добавьте в `.env` имя компьютера (на Mac: `scutil --get LocalHostName`) строчными буквами и настоящий секрет, затем повторите команду запуска:

```bash
WEB_BIND=0.0.0.0
SITE_URL=http://имя-компьютера.local:3000
TRUSTED_ORIGINS=http://192.168.0.10:3000   # запасной адрес по IP
BETTER_AUTH_SECRET=                        # openssl rand -hex 32
```

Без `BETTER_AUTH_SECRET` действует значение из репозитория, и вход может подделать любой в той же сети. В чужих сетях уберите `WEB_BIND`: соединение идёт без шифрования.

## Запуск для разработки

Код обновляется на лету. Порт 3000 общий, поэтому сначала остановите сайт в Docker: `docker compose stop web api`.

Нужны [Bun](https://bun.sh) 1.4+, Node.js 22+ и запущенный Docker.

```bash
bun install
bun run db:up
bun run db:migrate
bun run data:import   # около 3 секунд
bun run db:seed
bun run dev
```

- Приложение: http://localhost:3000
- Состояние API: http://localhost:3000/api/v1/health, ответ `{"status":"ok","db":"ok"}`

Письма (сброс пароля) отправляет [Resend](https://resend.com). Без `RESEND_API_KEY` они выводятся в лог API. Без `EMAIL_FROM` Resend доставляет письма только владельцу ключа.

Админка открывается по адресу http://localhost:3000/admin после `bun run admin:grant <email>`.

Файл `.env` нужен, только если стандартные значения не подходят: `cp .env.example .env`.

## Проверка

```bash
bun run check   # Biome, TypeScript, тесты (нужна запущенная база)
bun run build
bun run e2e     # один раз перед этим: bunx playwright install chromium
```

`bun run db:down` останавливает базу, данные сохраняются.

## Выпуск на сервер

Нужны сервер с Docker и домен, который на него указывает. Открыты должны быть только порты 80 и 443.

```bash
cp .env.prod.example .env   # заполните: адрес сайта, три секрета, ключ Resend, отправитель
docker compose -f docker-compose.prod.yml up -d --build --wait
```

Команда сама создаёт базу, загружает Коран и уроки, а Caddy получает сертификат HTTPS. Обновление версии: `git pull` и та же команда. Правки из админки сохраняются.

`POSTGRES_PASSWORD` задаётся один раз: после первого запуска смена значения в `.env` не меняет пароль самой базы.

Роль админа:

```bash
docker compose -f docker-compose.prod.yml exec api bun run scripts/admin-grant.ts <email>
```

### Резервные копии

Контейнер `backup` раз в сутки кладёт в `./backups` копию базы (`.dump`) и аудио букв (`.uploads.tgz`) и хранит их 14 дней. **Копируйте эту папку на другую машину**: при потере сервера она пропадёт вместе с ним.

```bash
# копия сейчас
docker compose -f docker-compose.prod.yml exec backup sh /backup.sh once
# восстановление: время берётся из имени файла, текущие данные будут заменены
docker compose -f docker-compose.prod.yml exec backup sh /backup.sh restore 20261227-030000
```

## Источники

Файлы лежат в `data/raw` без изменений, их SHA-256 проверяется при импорте.

| Данные | Источник | Условия |
|---|---|---|
| Арабский текст, версия 1.1, и метаданные | [Tanzil](https://tanzil.net) | CC BY 3.0, текст не менять |
| Перевод на азербайджанский, Əlixan Musayev, версия 1.0.4, и названия сур | [QuranEnc.com](https://quranenc.com/en/browse/azeri_musayev) | Не менять, указывать источник и версию |
| Тайминги слов, выпуск 2016-11-24 | [cpfair/quran-align](https://github.com/cpfair/quran-align) | CC BY 4.0 |
| Аудио аятов, Хусари (Muallim) | [EveryAyah](https://everyayah.com) | Только для разработки: перед публичным запуском нужно разрешение |
| Шрифты Amiri Quran и Noto Sans | [Amiri](https://github.com/aliftype/amiri), [Noto](https://fonts.google.com/noto) | SIL OFL 1.1, тексты лицензий рядом со шрифтами |
