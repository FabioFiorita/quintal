import { expect, test } from "vitest";
import { createLocalTastikClient } from "../../lists/adapters/local.ts";
import { testTastikAccount } from "./testing.ts";

testTastikAccount("in-memory account", (sources) => createLocalTastikClient(sources));

test("starts signed in so screens can be built without the sign-in flow", async () => {
  const client = createLocalTastikClient();
  expect(await client.session()).toEqual({
    account: { id: "local-you@example.com", email: "you@example.com" },
  });
});

test("can start signed out and shows the last code for a local sign-in", async () => {
  const client = createLocalTastikClient({ account: null });
  expect(await client.session()).toBeNull();
  await client.sendSignInCode({ email: "ada@example.com" });
  const code = client.lastCode("ada@example.com") ?? "";
  await client.signIn({ email: "ada@example.com", code });
  expect(await client.session()).toMatchObject({ account: { email: "ada@example.com" } });
});
