import { emptyTestDatabase } from "@quintal/api/testing";
import { afterEach, beforeEach, expect, test } from "vitest";
import { emailFromEnv } from "./index.ts";

interface TestStatement {
  bind(...values: unknown[]): TestStatement;
  all(): Promise<{ results: Record<string, unknown>[] }>;
}
interface TestDatabase {
  prepare(sql: string): TestStatement;
  batch(statements: TestStatement[]): Promise<unknown>;
}

const from = "Example <hello@example.com>";
const email = {
  to: "ana@example.com",
  subject: "Hello",
  html: "<p>https://example.com/confirm</p>",
  text: "https://example.com/confirm",
};

let database: ReturnType<typeof emptyTestDatabase<TestDatabase>>;
let requests: string[];
const request: typeof fetch = async (input) => {
  requests.push(new Request(input).url);
  return Response.json({ id: "email-1" });
};

beforeEach(() => {
  database = emptyTestDatabase();
  requests = [];
});
afterEach(() => database.dispose());

async function tables() {
  const { results } = await database.db
    .prepare("SELECT name FROM sqlite_schema WHERE type = 'table'")
    .all();
  return results.map(({ name }) => name);
}

test("a server that keeps its emails sends nothing, even with a Resend key, and the emails can be read", async () => {
  const send = emailFromEnv(
    { KEEP_EMAILS: "true", RESEND_API_KEY: "re_test", DB: database.db },
    from,
    request,
  );
  await send(email);
  await send({ ...email, subject: "Hello again" });
  expect(requests).toEqual([]);
  const { results } = await database.db
    .prepare("SELECT recipient, subject, text, html FROM kept_emails ORDER BY id DESC")
    .all();
  expect(results).toEqual([
    { recipient: email.to, subject: "Hello again", text: email.text, html: email.html },
    { recipient: email.to, subject: "Hello", text: email.text, html: email.html },
  ]);
});

test("kept emails are dropped after a week", async () => {
  const send = emailFromEnv({ KEEP_EMAILS: "true", DB: database.db }, from, request);
  await send({ ...email, subject: "Old" });
  await database.db.batch([
    database.db.prepare("UPDATE kept_emails SET sent_at = datetime('now', '-8 days')"),
  ]);
  await send({ ...email, subject: "New" });
  const { results } = await database.db.prepare("SELECT subject FROM kept_emails").all();
  expect(results).toEqual([{ subject: "New" }]);
});

test("a server with only a Resend key sends through Resend and keeps nothing", async () => {
  for (const env of [{}, { KEEP_EMAILS: "false" }]) {
    await emailFromEnv(
      { ...env, RESEND_API_KEY: "re_test", DB: database.db },
      from,
      request,
    )(email);
  }
  expect(requests).toEqual(["https://api.resend.com/emails", "https://api.resend.com/emails"]);
  expect(await tables()).toEqual([]);
});

test("a server with neither fails the email instead of losing it quietly", async () => {
  await expect(emailFromEnv({ DB: database.db }, from, request)(email)).rejects.toThrow(
    "No email was sent: this server has neither RESEND_API_KEY nor KEEP_EMAILS.",
  );
  expect(await tables()).toEqual([]);
});
