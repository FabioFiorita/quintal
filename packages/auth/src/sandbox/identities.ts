import type { SocialSignInOptions } from "../server/auth.ts";
import { testAppleKey } from "../testing/apple-key.ts";
import { testIdentityProviders } from "../testing/identity-providers.ts";

type Identities = Awaited<ReturnType<typeof start>>;

let started: Promise<Identities> | undefined;

async function start() {
  const apple = { clientId: "sandbox.quintal.web", appBundleIdentifier: "sandbox.quintal.app" };
  const google = { clientId: "sandbox.apps.googleusercontent.com", clientSecret: "sandbox" };
  const providers = await testIdentityProviders({
    audiences: { apple: apple.appBundleIdentifier, google: google.clientId },
  });
  globalThis.fetch = providers.fetch(globalThis.fetch);
  const { privateKey } = await testAppleKey();
  const socialSignIn: SocialSignInOptions = {
    google,
    apple: {
      ...apple,
      teamId: "SANDBOX123",
      keyId: "SANDBOXKEY",
      privateKey,
    },
  };
  return {
    socialSignIn,
    idToken: providers.idToken,
    authorizationCode: providers.authorizationCode,
  };
}

export function sandboxIdentities() {
  started ??= start();
  return started;
}
