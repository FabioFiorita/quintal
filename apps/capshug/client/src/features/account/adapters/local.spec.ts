import { localAuthenticatorCode } from "@quintal/auth/client/local";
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
    freshDevice: () => ({ ...client, ...client.anotherDevice() }),
    openLink: client.openLink,
    authenticatorCode: async () => localAuthenticatorCode,
    signedInOnly: (signedIn) => signedIn.signedInDevices(),
  };
});
