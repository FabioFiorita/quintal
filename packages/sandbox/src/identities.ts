import { generateKeyPairSync } from "node:crypto";
import type { SocialSignInOptions } from "@quintal/auth/server";
import { testIdentityProviders } from "@quintal/auth/testing";

type Identities = Awaited<ReturnType<typeof start>>;

let started: Promise<Identities> | undefined;

async function start() {
  const apple = { clientId: "sandbox.quintal.web", appBundleIdentifier: "sandbox.quintal.app" };
  const google = { clientId: "sandbox.apps.googleusercontent.com", clientSecret: "sandbox" };
  const providers = await testIdentityProviders({
    audiences: { apple: apple.appBundleIdentifier, google: google.clientId },
  });
  globalThis.fetch = providers.fetch(globalThis.fetch);
  const { privateKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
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
