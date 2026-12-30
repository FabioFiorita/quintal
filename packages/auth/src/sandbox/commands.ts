import { sandboxPassword } from "@quintal/api/sandbox/address";
import { tokenSessionHeader, type SocialProvider } from "../contracts/schemas.ts";
import type { AccountEmail } from "../server/email.ts";
import type { accountStore } from "../server/store.ts";
import { authenticatorCode } from "../testing/authenticator-code.ts";
import type { SocialIdentity } from "../testing/identity-providers.ts";
import { sandboxIdentities } from "./identities.ts";
import { atProviderPages, providerPage } from "./provider-pages.ts";

export interface SandboxPerson {
  readonly account?: string | null;
  readonly name?: string;
  readonly userAgent?: string;
  readonly otherDevices?: readonly { userAgent: string; lastActiveAt: string }[];
}

interface AccountServer {
  readonly origin: string;
  readonly db: Parameters<typeof accountStore>[0];
  readonly fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  readonly lastEmail: (email: string, kind: AccountEmail["kind"]) => AccountEmail | undefined;
}

export function accountSandbox({ origin, db, fetch: ask, lastEmail }: AccountServer) {
  let authenticatorLink: string | undefined;

  async function enter(way: "sign-up" | "sign-in", email: string, name = "", userAgent = "") {
    const response = await ask(`${origin}/api/auth/${way}/email`, {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
        "user-agent": userAgent,
        [tokenSessionHeader]: "true",
      },
      body: JSON.stringify({ email, password: sandboxPassword, name }),
    });
    if (!response.ok) throw new Error(`${email} can't ${way}: ${await response.text()}`);
    const { token } = (await response.json()) as { token: string };
    return { token, session: response.headers.get("set-auth-token") };
  }

  return {
    async fetch(request: Request) {
      const response =
        (await providerPage(request)) ?? (await atProviderPages(request, await ask(request)));
      if (response.ok && new URL(request.url).pathname === "/api/auth/two-factor/enable") {
        const { totpURI } = (await response.clone().json()) as { totpURI?: string };
        authenticatorLink = totpURI;
      }
      return response;
    },
    commands: {
      async begin({ account, name, userAgent, otherDevices = [] }: SandboxPerson) {
        const email = account === undefined ? "you@example.com" : account;
        const own = email === null ? null : await enter("sign-up", email, name, userAgent);
        await db.prepare("UPDATE user SET email_verified = 1").run();
        for (const other of otherDevices) {
          const device = await enter("sign-in", email ?? "", "", other.userAgent);
          await db
            .prepare("UPDATE session SET updated_at = ? WHERE token = ?")
            .bind(Date.parse(other.lastActiveAt), device.token)
            .run();
        }
        return own?.session ?? null;
      },
      lastEmail: (email: string, kind: AccountEmail["kind"]) => lastEmail(email, kind) ?? null,
      async openLink(link: string) {
        await ask(link, { redirect: "manual" });
      },
      async idToken(provider: SocialProvider, identity: SocialIdentity) {
        return (await sandboxIdentities()).idToken(provider, identity);
      },
      async authenticatorCode() {
        if (!authenticatorLink) throw new Error("Nobody has turned on two-step sign-in here.");
        return authenticatorCode(authenticatorLink);
      },
    },
  };
}

export type AccountCommands = ReturnType<typeof accountSandbox>["commands"];
