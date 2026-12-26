// Тесты всегда работают с отдельной базой, даже если в .env указана рабочая.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://oxu:oxu@localhost:5432/oxu_test";
