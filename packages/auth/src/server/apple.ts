import { z } from "zod";

export interface AppleSignInOptions {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
  appBundleIdentifier?: string;
}

export const appleOrigin = "https://appleid.apple.com";
export const appleTokenUrl = `${appleOrigin}/auth/token`;
export const appleRevokeUrl = `${appleOrigin}/auth/revoke`;
const clientSecretLifetime = 5 * 60;

const appleTokens = z.object({ refresh_token: z.string().min(1), id_token: z.string().min(1) });
const tokenClaims = z.object({ sub: z.string(), aud: z.union([z.string(), z.array(z.string())]) });

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCodePoint(...bytes))
    .replace(/=+$/, "")
    .replaceAll("+", "-")
    .replaceAll("/", "_");

const encodeJson = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

function pkcs8(privateKey: string) {
  const body = privateKey
    .replaceAll("\\n", "\n")
    .replace(/-----(?:BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  return Uint8Array.from(atob(body), (character) => character.codePointAt(0) ?? 0);
}

export function nativeClientId(apple: AppleSignInOptions) {
  return apple.appBundleIdentifier ?? apple.clientId;
}

export async function appleClientSecret(
  apple: AppleSignInOptions,
  clientId: string,
  now = Date.now(),
) {
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pkcs8(apple.privateKey),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const issuedAt = Math.floor(now / 1000);
  const unsigned = `${encodeJson({ alg: "ES256", kid: apple.keyId })}.${encodeJson({
    iss: apple.teamId,
    iat: issuedAt,
    exp: issuedAt + clientSecretLifetime,
    aud: appleOrigin,
    sub: clientId,
  })}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(unsigned),
  );
  return `${unsigned}.${base64url(new Uint8Array(signature))}`;
}

export function tokenClaimsOf(token: string) {
  try {
    const [, payload = ""] = token.split(".");
    const json = atob(payload.replaceAll("-", "+").replaceAll("_", "/"));
    const claims = tokenClaims.safeParse(JSON.parse(json));
    return claims.success ? claims.data : null;
  } catch {
    return null;
  }
}

async function postForm(url: string, form: Record<string, string>) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams(form),
  });
}

export async function exchangeAppleCode(apple: AppleSignInOptions, code: string) {
  const clientId = nativeClientId(apple);
  const response = await postForm(appleTokenUrl, {
    client_id: clientId,
    client_secret: await appleClientSecret(apple, clientId),
    code,
    grant_type: "authorization_code",
  });
  if (!response.ok) throw new Error(`Apple refused the authorization code (${response.status}).`);
  const tokens = appleTokens.parse(await response.json());
  return { refreshToken: tokens.refresh_token, idToken: tokens.id_token };
}

function issuedTo(apple: AppleSignInOptions, idToken: string | null | undefined) {
  const audience = idToken ? tokenClaimsOf(idToken)?.aud : undefined;
  const clientIds = [apple.clientId, apple.appBundleIdentifier];
  const issuer = [audience].flat().find((id) => id !== undefined && clientIds.includes(id));
  return issuer ?? nativeClientId(apple);
}

export async function revokeAppleToken(
  apple: AppleSignInOptions,
  { refreshToken, idToken }: { refreshToken: string; idToken?: string | null },
) {
  const clientId = issuedTo(apple, idToken);
  const response = await postForm(appleRevokeUrl, {
    client_id: clientId,
    client_secret: await appleClientSecret(apple, clientId),
    token: refreshToken,
    token_type_hint: "refresh_token",
  });
  if (!response.ok) throw new Error(`Apple refused to revoke the token (${response.status}).`);
}
