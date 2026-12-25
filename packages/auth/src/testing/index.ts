function base32Bytes(text: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = text
    .replace(/=+$/, "")
    .toUpperCase()
    .split("")
    .map((letter) => alphabet.indexOf(letter).toString(2).padStart(5, "0"))
    .join("");
  return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => Number.parseInt(byte, 2));
}

export async function authenticatorCode(link: string, at = Date.now()) {
  const secret = new URL(link).searchParams.get("secret") ?? "";
  const key = await crypto.subtle.importKey(
    "raw",
    base32Bytes(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const counter = new DataView(new ArrayBuffer(8));
  counter.setBigUint64(0, BigInt(Math.floor(at / 30_000)));
  const hash = new Uint8Array(await crypto.subtle.sign("HMAC", key, counter.buffer));
  const offset = (hash.at(-1) ?? 0) & 0xf;
  const value = new DataView(hash.buffer).getUint32(offset) & 0x7fffffff;
  return String(value % 1_000_000).padStart(6, "0");
}

export { codeChallenge, randomToken } from "../server/tokens.ts";
export { testAccountEmails } from "./account-emails.ts";
export {
  testIdentityProviders,
  type TestIdentityProviders,
  type TestIdentityProvidersOptions,
} from "./identity-providers.ts";
export type { SocialHarness } from "./social-sign-in.ts";
export {
  testAccountClient,
  type AccountHarness,
  type AccountMailbox,
  type RejectsWith,
} from "./account-client.ts";
export { appLinkPathsClaim, appsOpeningLink } from "./apple-app-site-association.ts";
