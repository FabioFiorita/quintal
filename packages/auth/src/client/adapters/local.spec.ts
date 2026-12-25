import { testAccountClient } from "../../testing/account-client.ts";
import { testSocialSignIn } from "../../testing/social-sign-in.ts";
import {
  localAccount,
  localAuthenticatorCode,
  localIdToken,
  type LocalAccountOptions,
} from "./local.ts";
import { exampleAccount as product } from "../../testing/example-product.ts";
import { rejectsWith } from "./testing.ts";

function device(options: LocalAccountOptions) {
  const account = localAccount(options, product, async () => {});
  return { ...account.methods, account };
}

function harness(mailbox: Parameters<Parameters<typeof testAccountClient>[1]>[0]) {
  const client = device({ deliverEmail: mailbox.deliver });
  return {
    client,
    freshDevice: () => ({ ...client.account.anotherDevice(), account: client.account }),
    openLink: client.account.openLink,
    authenticatorCode: async () => localAuthenticatorCode,
    signedInOnly: (signedIn: typeof client) => signedIn.signedInDevices(),
  };
}

testAccountClient<ReturnType<typeof device>>("in-memory account", harness, rejectsWith);

testSocialSignIn<ReturnType<typeof device>>(
  "in-memory social sign-in",
  (mailbox) => ({
    ...harness(mailbox),
    idToken: async (provider, identity) => localIdToken(provider, identity),
    callbackUrl: (provider) => `${product.origin}/api/auth/callback/${provider}`,
  }),
  rejectsWith,
);
