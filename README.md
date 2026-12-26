# Oxu

Веб-приложение для обучения чтению Корана с азербайджанской транскрипцией. ТЗ: [SPEC.md](SPEC.md).

## Запуск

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

Файл `.env` нужен, только если стандартные значения не подходят: `cp .env.example .env`.

## Проверка

```bash
bun run check   # Biome, TypeScript, тесты (нужна запущенная база)
bun run build
bun run e2e     # один раз перед этим: bunx playwright install chromium
```

`bun run db:down` останавливает базу, данные сохраняются.

## Источники

Файлы лежат в `data/raw` без изменений, их SHA-256 проверяется при импорте.

| Данные | Источник | Условия |
|---|---|---|
| Арабский текст, версия 1.1, и метаданные | [Tanzil](https://tanzil.net) | CC BY 3.0, текст не менять |
| Перевод на азербайджанский, Əlixan Musayev, версия 1.0.4, и названия сур | [QuranEnc.com](https://quranenc.com/en/browse/azeri_musayev) | Не менять, указывать источник и версию |
| Тайминги слов, выпуск 2016-11-24 | [cpfair/quran-align](https://github.com/cpfair/quran-align) | CC BY 4.0 |
| Аудио аятов, Хусари (Muallim) | [EveryAyah](https://everyayah.com) | Только для разработки: перед публичным запуском нужно разрешение |
| Шрифты Amiri Quran и Noto Sans | [Amiri](https://github.com/aliftype/amiri), [Noto](https://fonts.google.com/noto) | SIL OFL 1.1, тексты лицензий рядом со шрифтами |
