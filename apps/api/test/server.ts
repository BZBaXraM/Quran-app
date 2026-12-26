import type { AddressInfo } from "node:net";
import { createAccessTokens } from "../src/access-token";
import { createApp } from "../src/app";
import { createAuth } from "../src/auth";
import { createDb } from "../src/db/client";
import type { Email } from "../src/email";
import { parseEnv } from "../src/env";
import type { Revalidate } from "../src/revalidate";

const WEB_URL = "http://localhost:3000";

export async function startTestServer({
  databaseUrl = parseEnv(process.env).DATABASE_URL,
  audioBaseUrl,
  uploadDir = "./uploads",
  now = () => new Date(),
  revalidate = async () => true,
}: {
  databaseUrl?: string;
  audioBaseUrl?: string;
  uploadDir?: string;
  now?: () => Date;
  revalidate?: Revalidate;
} = {}) {
  const db = createDb(databaseUrl);
  const emails: Email[] = [];
  const secret = "test-secret-test-secret-test-secret";
  const access = createAccessTokens(secret, WEB_URL);
  const auth = createAuth({
    db,
    access,
    secret,
    baseUrl: WEB_URL,
    sendEmail: async (email) => {
      emails.push(email);
    },
  });
  const server = createApp({ db, auth, access, audioBaseUrl, uploadDir, now, revalidate }).listen(
    0,
  );
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address() as AddressInfo;
  const origin = `http://localhost:${port}`;
  return {
    db,
    access,
    emails,
    origin,
    url: `${origin}/api/v1`,
    async stop() {
      server.closeAllConnections();
      server.close();
      await db.$client.end({ timeout: 1 });
    },
  };
}

export type TestServer = Awaited<ReturnType<typeof startTestServer>>;

export function confirmToken(server: TestServer, email: string) {
  const letter = server.emails.findLast((e) => e.to === email && e.text.includes("email-tesdiq"));
  return letter?.text.match(/email-tesdiq\?token=([^\s&]+)/)?.[1];
}

/** Посетитель со своими cookie. */
export function createVisitor(server: TestServer) {
  let cookies = new Map<string, string>();
  return {
    get cookie() {
      return [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    },
    /** Как в браузере через 15 минут: access-токен исчез, refresh-токен остался. */
    expireAccess() {
      cookies.delete(server.access.accessCookie);
    },
    copyCookies(cookie: string) {
      cookies = new Map(
        cookie.split("; ").map((c) => c.split(/=(.*)/s).slice(0, 2) as [string, string]),
      );
    },
    async request(
      method: string,
      path: string,
      body?: unknown,
      headers: Record<string, string> = {},
    ) {
      const res = await fetch(server.origin + path, {
        method,
        headers: {
          Origin: WEB_URL,
          Cookie: this.cookie,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      for (const line of res.headers.getSetCookie()) {
        const [, name = "", value = ""] = line.match(/^([^=]+)=([^;]*)/) ?? [];
        if (value === "" || /max-age=0/i.test(line)) cookies.delete(name);
        else cookies.set(name, value);
      }
      return res;
    },
    async signUp(extra: Record<string, unknown> = {}) {
      const email = `${crypto.randomUUID()}@example.com`;
      const body = { name: "Test", email, password: "correct-password", ...extra };
      const res = await this.request("POST", "/api/auth/sign-up/email", body);
      // Подтверждаем ссылкой из письма, как ученик. Без письма (регистрация отклонена) входа нет.
      const token = confirmToken(server, email);
      if (token) await this.request("GET", `/api/auth/verify-email?token=${token}`);
      return { email, status: res.status };
    },
  };
}
