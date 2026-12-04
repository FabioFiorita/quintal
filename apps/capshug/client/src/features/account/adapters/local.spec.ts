import { localAuthenticatorCode, localPassword } from "@quintal/auth/client/local";
import { expect, test } from "vitest";
import {
  createLocalCapshugClient,
  type LocalCapshugClient,
} from "../../medicines/adapters/local.ts";
import { testCapshugAccount } from "./testing.ts";

const newId = () => crypto.randomUUID();

testCapshugAccount<LocalCapshugClient>("in-memory account", (mailbox) => {
  const client = createLocalCapshugClient({ newId, deliverEmail: mailbox.deliver });
  return {
    client,
    freshDevice: () => client,
    openLink: client.openLink,
    authenticatorCode: async () => localAuthenticatorCode,
    signedInOnly: async (signedIn) => signedIn.requireAccount(),
  };
});

test("can start signed out, with the starting account's local password", async () => {
  const client = createLocalCapshugClient({ newId, account: "ana@example.com", signedIn: false });
  expect(await client.session()).toBeNull();
  await client.signIn({ email: "ana@example.com", password: localPassword });
  expect(await client.session()).toMatchObject({ account: { email: "ana@example.com" } });
});
