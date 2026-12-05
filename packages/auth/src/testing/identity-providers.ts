import { idTokenClaims, type SocialIdentity } from "../client/adapters/local.ts";
import type { SocialProvider } from "../contracts/schemas.ts";

const keyUrls: Record<SocialProvider, string> = {
  apple: "https://appleid.apple.com/auth/keys",
  google: "https://www.googleapis.com/oauth2/v3/certs",
};

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCodePoint(...bytes))
    .replace(/=+$/, "")
    .replaceAll("+", "-")
    .replaceAll("/", "_");

const encodeJson = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

export interface TestIdentityProvidersOptions {
  audiences: Record<SocialProvider, string>;
}

export async function testIdentityProviders({ audiences }: TestIdentityProvidersOptions) {
  const algorithm = {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: "SHA-256",
  };
  const keys = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  if (!("privateKey" in keys)) throw new Error("RSA key generation returned a single key.");
  const { privateKey } = keys;
  const kid = "quintal-test-key";
  const publicKey = {
    ...(await crypto.subtle.exportKey("jwk", keys.publicKey)),
    kid,
    alg: "RS256",
  };

  async function sign(claims: Record<string, unknown>) {
    const unsigned = `${encodeJson({ alg: "RS256", kid, typ: "JWT" })}.${encodeJson(claims)}`;
    const signature = await crypto.subtle.sign(
      algorithm.name,
      privateKey,
      new TextEncoder().encode(unsigned),
    );
    return `${unsigned}.${base64url(new Uint8Array(signature))}`;
  }

  return {
    idToken: (
      provider: SocialProvider,
      identity: SocialIdentity,
      changes: Record<string, unknown> = {},
    ) => sign({ ...idTokenClaims(provider, identity, audiences[provider]), ...changes }),
    fetch(send: typeof fetch): typeof fetch {
      return async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        const published = Object.values(keyUrls).includes(url);
        return published ? Response.json({ keys: [publicKey] }) : send(input, init);
      };
    },
  };
}

export type TestIdentityProviders = Awaited<ReturnType<typeof testIdentityProviders>>;
