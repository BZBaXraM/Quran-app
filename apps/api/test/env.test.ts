import { describe, expect, test } from "bun:test";
import { parseEnv } from "../src/env";

const production = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://u:p@db:5432/oxu",
  BETTER_AUTH_SECRET: "x".repeat(32),
  REVALIDATE_SECRET: "y".repeat(16),
  RESEND_API_KEY: "re_test",
  EMAIL_FROM: "Oxu <no-reply@example.com>",
};

describe("parseEnv", () => {
  test("в разработке работает без .env", () => {
    const env = parseEnv({});
    expect(env.API_PORT).toBe(4000);
    expect(env.DATABASE_URL).toContain("localhost:5432/oxu");
  });

  test("аудио по умолчанию есть только в разработке", () => {
    expect(parseEnv({}).AUDIO_BASE_URL).toStartWith("https://");
    expect(parseEnv({ ...production, AUDIO_BASE_URL: "" }).AUDIO_BASE_URL).toBeUndefined();
  });

  test("пустая строка считается незаданной", () => {
    expect(parseEnv({ BETTER_AUTH_SECRET: "", RESEND_API_KEY: "" }).RESEND_API_KEY).toBeUndefined();
  });

  test("принимает полный набор для продакшена", () => {
    expect(parseEnv(production).NODE_ENV).toBe("production");
  });

  test.each([
    "DATABASE_URL",
    "BETTER_AUTH_SECRET",
    "REVALIDATE_SECRET",
    "RESEND_API_KEY",
    "EMAIL_FROM",
  ])("в продакшене требует %s", (key) => {
    expect(() => parseEnv({ ...production, [key]: "" })).toThrow(key);
  });

  test("называет неверную переменную, но не печатает её значение", () => {
    let message = "";
    try {
      parseEnv({ DATABASE_URL: "mysql://root:hunter2@localhost/oxu" });
    } catch (err) {
      message = String(err);
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("hunter2");
  });

  test("отклоняет неверный порт", () => {
    expect(() => parseEnv({ API_PORT: "abc" })).toThrow("API_PORT");
  });
});
