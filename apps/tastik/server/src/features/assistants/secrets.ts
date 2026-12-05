import type { Secrets } from "./domain.ts";

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function sha256(text: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

export const webCryptoSecrets: Secrets = {
  newSecret: () => base64Url(crypto.getRandomValues(new Uint8Array(32))),
  hash: async (secret) =>
    Array.from(await sha256(secret), (byte) => byte.toString(16).padStart(2, "0")).join(""),
  pkceChallenge: async (verifier) => base64Url(await sha256(verifier)),
};
