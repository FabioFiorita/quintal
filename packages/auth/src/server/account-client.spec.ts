import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { testAccountClient, type AccountMailbox } from "../testing/account-client.ts";
import { testIdentityProviders } from "../testing/identity-providers.ts";
import { authenticatorCode } from "../testing/index.ts";
import { testSocialSignIn } from "../testing/social-sign-in.ts";
import {
  createAuthTestServer,
  testOrigin,
  testPhoneOrigin,
  testSocialProviders,
} from "./testing.ts";
import { memorySessionStore } from "../client/session-store.ts";
import { accountFetch, httpAccount } from "../client/adapters/http.ts";
import { exampleProduct, Refused, rejectsWith } from "../client/adapters/testing.ts";

let server: Awaited<ReturnType<typeof createAuthTestServer>>;
let mailbox: AccountMailbox | undefined;
const providers = await testIdentityProviders({
  audiences: {
    apple: testSocialProviders.apple.appBundleIdentifier,
    google: testSocialProviders.google.clientId,
  },
});

beforeAll(async () => {
  vi.stubGlobal("fetch", providers.fetch(globalThis.fetch));
  server = await createAuthTestServer({
    onAccountEmail: ({ kind, email, link }) => mailbox?.deliver({ kind, email, link }),
  });
});

afterAll(async () => {
  await server?.dispose();
  vi.unstubAllGlobals();
});

function device() {
  const session = memorySessionStore();
  const client = httpAccount({
    baseUrl: testOrigin,
    fetch: accountFetch({ fetch: server.fetch, session, appOrigin: testPhoneOrigin }),
    session,
    product: exampleProduct,
  });
  const signedInOnly = async () => {
    const response = await accountFetch({ fetch: server.fetch, session })(
      `${testOrigin}/api/auth/get-session`,
    );
    if ((await response.json()) === null) throw new Refused(401, "not_signed_in");
  };
  return Object.assign(client, { signedInOnly });
}

type Device = ReturnType<typeof device>;

async function harness(next: AccountMailbox) {
  mailbox = next;
  await server.reset();
  return {
    client: device(),
    freshDevice: device,
    authenticatorCode,
    signedInOnly: (client: Device) => client.signedInOnly(),
    openLink: async (link: string) => {
      const response = await server.fetch(link);
      if (response.status >= 400) throw new Error(`The link failed with HTTP ${response.status}`);
    },
  };
}

testAccountClient<Device>("HTTP account with local D1", harness, rejectsWith);

testSocialSignIn<Device>(
  "HTTP social sign-in with local D1",
  async (next) => ({
    ...(await harness(next)),
    idToken: providers.idToken,
    callbackUrl: (provider) => `${testOrigin}/api/auth/callback/${provider}`,
  }),
  rejectsWith,
);

describe("a phone set to Brazilian Portuguese", () => {
  const ana = { email: "ana@example.com", password: "correct horse battery" };

  function phone(language: string) {
    const session = memorySessionStore();
    return httpAccount({
      baseUrl: testOrigin,
      fetch: accountFetch({ fetch: server.fetch, session, appOrigin: testPhoneOrigin, language }),
      session,
      product: exampleProduct,
    });
  }

  test("signs up and gets the confirmation email, and the page its link opens, in Portuguese", async () => {
    mailbox = undefined;
    await server.reset();
    await phone("pt-BR").signUp(ana);
    const confirmation = server.lastEmail(ana.email, "verify_email");
    expect(confirmation?.locale).toBe("pt-BR");
    const confirming = await server.fetch(confirmation?.link ?? "", { redirect: "manual" });
    expect(confirming.headers.get("location")).toBe("/api/auth/email-confirmed?lang=pt-BR");
  });

  test("asks again for the confirmation email, and for a new password, in Portuguese", async () => {
    mailbox = undefined;
    await server.reset();
    await phone("en").signUp(ana);
    expect(server.lastEmail(ana.email, "verify_email")?.locale).toBe("en");
    const portuguese = phone("pt-BR");
    await portuguese.signIn(ana);
    await portuguese.resendVerification();
    expect(server.lastEmail(ana.email, "verify_email")?.locale).toBe("pt-BR");
    await phone("pt-BR").requestPasswordReset({ email: ana.email });
    const reset = server.lastEmail(ana.email, "reset_password");
    expect(reset?.locale).toBe("pt-BR");
    const opening = await server.fetch(reset?.link ?? "", { redirect: "manual" });
    const landing = new URL(opening.headers.get("location") ?? "", testOrigin);
    expect(landing.pathname).toBe("/reset-password");
    expect(landing.searchParams.get("lang")).toBe("pt-BR");
    expect(landing.searchParams.get("token")).toBeTruthy();
  });
});
