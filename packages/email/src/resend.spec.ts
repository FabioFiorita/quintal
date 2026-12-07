import { expect, test } from "vitest";
import { resendEmail } from "./index.ts";

const sender = { apiKey: "re_test", from: "Example <hello@example.com>" };

function answering(status: number) {
  const requests: Request[] = [];
  const request: typeof fetch = async (input, init) => {
    requests.push(new Request(input, init));
    return Response.json({ id: "email-1" }, { status });
  };
  return { requests, send: resendEmail(sender, request) };
}

test("posts one email with its HTML and plain-text parts from the sender to Resend with the API key", async () => {
  const { requests, send } = answering(200);
  await send({
    to: "ana@example.com",
    subject: "Hello",
    html: "<p>Line one</p>",
    text: "Line one\n\nLine two",
  });
  expect(requests).toHaveLength(1);
  const [sent] = requests;
  expect(sent?.method).toBe("POST");
  expect(sent?.url).toBe("https://api.resend.com/emails");
  expect(sent?.headers.get("authorization")).toBe("Bearer re_test");
  expect(sent?.headers.get("content-type")).toBe("application/json");
  expect(await sent?.json()).toEqual({
    from: "Example <hello@example.com>",
    to: ["ana@example.com"],
    subject: "Hello",
    html: "<p>Line one</p>",
    text: "Line one\n\nLine two",
  });
});

test("an email Resend refuses fails with the HTTP status", async () => {
  const { send } = answering(422);
  await expect(
    send({ to: "ana@example.com", subject: "Hello", html: "<p>Hi</p>", text: "Hi" }),
  ).rejects.toThrow("Resend refused the email with HTTP 422.");
});

test("an email with a once key carries it to Resend, so a retry of the same email isn't sent twice", async () => {
  const { requests, send } = answering(200);
  await send({ to: "ana@example.com", subject: "Hello", html: "<p>Hi</p>", text: "Hi" });
  await send({
    to: "ana@example.com",
    subject: "Hello",
    html: "<p>Hi</p>",
    text: "Hi",
    onceKey: "trial-ending/account-1/2026-12-10T17:30:00.000Z",
  });
  expect(requests.map((sent) => sent.headers.get("idempotency-key"))).toEqual([
    null,
    "trial-ending/account-1/2026-12-10T17:30:00.000Z",
  ]);
  expect(await requests[1]?.json()).not.toHaveProperty("onceKey");
});
