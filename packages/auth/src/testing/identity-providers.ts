import type { SocialProvider } from "../contracts/schemas.ts";
import { toBase64Url } from "../contracts/base64-url.pure.ts";

export interface SocialIdentity {
  subject: string;
  email: string;
  emailVerified?: boolean;
  privateEmail?: boolean;
  name?: string;
}

const issuers: Record<SocialProvider, string> = {
  apple: "https://appleid.apple.com",
  google: "https://accounts.google.com",
};

function idTokenClaims(
  provider: SocialProvider,
  { subject, email, emailVerified = true, privateEmail = false, name }: SocialIdentity,
  audience: string,
) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const times = { iat: issuedAt, exp: issuedAt + 600 };
  if (provider === "apple") {
    return {
      iss: issuers.apple,
      aud: audience,
      sub: subject,
      email,
      email_verified: String(emailVerified),
      ...(privateEmail ? { is_private_email: "true" } : {}),
      ...times,
    };
  }
  return {
    iss: issuers.google,
    aud: audience,
    sub: subject,
    email,
    email_verified: emailVerified,
    ...(name === undefined ? {} : { name }),
    ...times,
  };
}

const keyUrls: Record<SocialProvider, string> = {
  apple: "https://appleid.apple.com/auth/keys",
  google: "https://www.googleapis.com/oauth2/v3/certs",
};

const appleOrigin = "https://appleid.apple.com";
const appleTokenUrl = `${appleOrigin}/auth/token`;
const appleRevokeUrl = `${appleOrigin}/auth/revoke`;
const googleTokenUrl = "https://oauth2.googleapis.com/token";

export interface AppleRequest {
  url: string;
  form: Record<string, string>;
}

const encodeJson = (value: unknown) => toBase64Url(JSON.stringify(value));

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
    return `${unsigned}.${toBase64Url(new Uint8Array(signature))}`;
  }

  const appleCodes = new Map<string, SocialIdentity>();
  const googleCodes = new Map<string, SocialIdentity>();
  const appleRequests: AppleRequest[] = [];
  let revokeStatus = 200;

  async function answerApple(url: string, form: Record<string, string>) {
    appleRequests.push({ url, form });
    if (url === appleRevokeUrl) return new Response(null, { status: revokeStatus });
    if (url !== appleTokenUrl) throw new Error(`The test Apple doesn't answer ${url}.`);
    const identity = appleCodes.get(form.code ?? "");
    if (!identity || form.grant_type !== "authorization_code") {
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    }
    appleCodes.delete(form.code ?? "");
    return Response.json({
      access_token: "apple-access-token",
      token_type: "Bearer",
      expires_in: 3600,
      refresh_token: `apple-refresh-${identity.subject}`,
      id_token: await sign(idTokenClaims("apple", identity, form.client_id ?? "")),
    });
  }

  async function answerGoogle(form: Record<string, string>) {
    const identity = googleCodes.get(form.code ?? "");
    if (!identity || form.grant_type !== "authorization_code") {
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    }
    googleCodes.delete(form.code ?? "");
    return Response.json({
      access_token: "google-access-token",
      token_type: "Bearer",
      expires_in: 3600,
      id_token: await sign(idTokenClaims("google", identity, form.client_id ?? "")),
    });
  }

  return {
    authorizationCode: (identity: SocialIdentity, provider: SocialProvider = "apple") => {
      const codes = provider === "apple" ? appleCodes : googleCodes;
      const code = `${provider}-code-${codes.size + 1}-${identity.subject}`;
      codes.set(code, identity);
      return code;
    },
    appleRequests: () => [...appleRequests],
    forgetAppleRequests: () => {
      appleRequests.length = 0;
      revokeStatus = 200;
    },
    refuseAppleRevoke: () => {
      revokeStatus = 503;
    },
    idToken: (
      provider: SocialProvider,
      identity: SocialIdentity,
      changes: Record<string, unknown> = {},
    ) => sign({ ...idTokenClaims(provider, identity, audiences[provider]), ...changes }),
    fetch(send: typeof fetch): typeof fetch {
      return async (input, init) => {
        const url = input instanceof Request ? input.url : String(input);
        if (Object.values(keyUrls).includes(url)) return Response.json({ keys: [publicKey] });
        if (!url.startsWith(appleOrigin) && url !== googleTokenUrl) return send(input, init);
        const body = input instanceof Request ? await input.text() : init?.body;
        if (!(body instanceof URLSearchParams) && typeof body !== "string") {
          throw new Error(`The test identity provider expects a form body for ${url}.`);
        }
        const form = Object.fromEntries(new URLSearchParams(body));
        return url === googleTokenUrl ? answerGoogle(form) : answerApple(url, form);
      };
    },
  };
}

export type TestIdentityProviders = Awaited<ReturnType<typeof testIdentityProviders>>;
