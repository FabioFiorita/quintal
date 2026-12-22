import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { createAuthTestServer, testOrigin } from "./testing.ts";

const ana = { name: "Ana", email: "ana@example.com", password: "correct horse battery" };
const waitUntil = vi.fn((work: Promise<unknown>) => void work);
let server: Awaited<ReturnType<typeof createAuthTestServer>>;

beforeAll(async () => {
  server = await createAuthTestServer({ waitUntil });
});

beforeEach(async () => {
  await server.reset();
  waitUntil.mockClear();
});

afterAll(() => server?.dispose());

function post(path: string, body: unknown) {
  return server.fetch(`${testOrigin}/api/auth${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: testOrigin },
    body: JSON.stringify(body),
  });
}

test("creating an account and asking for a new password answer without waiting for the email", async () => {
  expect((await post("/sign-up/email", ana)).status).toBe(200);
  expect(waitUntil).toHaveBeenCalledOnce();
  expect(server.lastEmail(ana.email, "verify_email")).toBeDefined();

  waitUntil.mockClear();
  const reset = { email: ana.email, redirectTo: "/reset" };
  expect((await post("/request-password-reset", reset)).status).toBe(200);
  expect(waitUntil).toHaveBeenCalledOnce();
  expect(server.lastEmail(ana.email, "reset_password")).toBeDefined();
});
