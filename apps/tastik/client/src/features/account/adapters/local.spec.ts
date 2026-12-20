import { createLocalTastikClient } from "../../lists/adapters/local.ts";
import { localAuthenticatorCode } from "@quintal/auth/client/local";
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
