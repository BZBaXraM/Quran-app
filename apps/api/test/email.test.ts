import { expect, test } from "bun:test";
import { createEmailSender } from "../src/email";

const letter = { to: "user@example.com", subject: "Тема", text: "Текст" };

test("письмо уходит в Resend с ключом и отправителем", async () => {
  const seen: { auth: string | null; body: unknown }[] = [];
  using server = Bun.serve({
    port: 0,
    async fetch(req) {
      seen.push({ auth: req.headers.get("authorization"), body: await req.json() });
      return Response.json({ id: "1" });
    },
  });
  await createEmailSender("re_test", "Oxu <no-reply@example.com>", server.url.href)(letter);
  expect(seen).toEqual([
    { auth: "Bearer re_test", body: { from: "Oxu <no-reply@example.com>", ...letter } },
  ]);
});

test("отказ и недоступность Resend не роняют запрос ученика", async () => {
  using server = Bun.serve({
    port: 0,
    fetch: () => Response.json({ name: "validation_error" }, { status: 403 }),
  });
  await createEmailSender("re_test", "Oxu", server.url.href)(letter);
  await createEmailSender("re_test", "Oxu", "http://127.0.0.1:1")(letter);
});
