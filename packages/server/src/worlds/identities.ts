import { generateKeyPairSync } from "node:crypto";
import type { SocialSignInOptions } from "@quintal/auth/server";
import { testIdentityProviders } from "@quintal/auth/testing";

type Identities = Awaited<ReturnType<typeof start>>;

let started: Promise<Identities> | undefined;

async function start() {
  const apple = { clientId: "world.quintal.web", appBundleIdentifier: "world.quintal.app" };
  const google = { clientId: "world.apps.googleusercontent.com", clientSecret: "world" };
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
      teamId: "WORLD12345",
      keyId: "WORLDKEY12",
      privateKey,
    },
  };
  return { socialSignIn, idToken: providers.idToken };
}

export function worldIdentities() {
  started ??= start();
  return started;
}
