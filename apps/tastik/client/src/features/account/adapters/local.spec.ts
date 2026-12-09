import { expect, test } from "vitest";
import { createLocalTastikClient } from "../../lists/adapters/local.ts";
import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { testTastikAccount } from "./testing.ts";

testTastikAccount("in-memory account", (mailbox) => {
  const client = createLocalTastikClient({ deliverEmail: mailbox.deliver });
  return {
    client,
    freshDevice: () => ({ ...client, ...client.anotherDevice() }),
    openLink: client.openLink,
    authenticatorCode: async () => localAuthenticatorCode,
    signedInOnly: (signedIn) => signedIn.signedInDevices(),
  };
});

test("starts signed in so screens can be built without the sign-in flow", async () => {
  const client = createLocalTastikClient();
  expect(await client.session()).toEqual({
    account: {
      id: "local-1",
      email: "you@example.com",
      name: "",
      emailVerified: true,
      twoFactorEnabled: false,
    },
  });
});

test("can start signed out, with the starting account's local password", async () => {
  const client = createLocalTastikClient({ account: "ana@example.com" });
  await client.signOut();
  expect(await client.session()).toBeNull();
  await client.signIn({ email: "ana@example.com", password: localPassword });
  expect(await client.session()).toMatchObject({ account: { email: "ana@example.com" } });
});
