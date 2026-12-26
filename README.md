# Oxu

Веб-приложение для обучения чтению Корана с азербайджанской транскрипцией. ТЗ: [SPEC.md](SPEC.md).

## Запуск

Нужны [Bun](https://bun.sh) 1.4+, Node.js 22+ и запущенный Docker.

```bash
bun install
bun run db:up
bun run dev
```

- Приложение: http://localhost:3000
- Состояние API: http://localhost:3000/api/v1/health, ответ `{"status":"ok","db":"ok"}`

Файл `.env` нужен, только если стандартные значения не подходят: `cp .env.example .env`.

## Проверка

```bash
bun run check   # Biome, TypeScript, тесты (нужна запущенная база)
bun run build
```

`bun run db:down` останавливает базу, данные сохраняются.

## Источники

Арабский текст: [Tanzil](https://tanzil.net), Uthmani, версия 1.1, лицензия CC BY 3.0. Файл `data/raw/quran-uthmani.xml` хранится без изменений.
