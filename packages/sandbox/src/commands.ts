import { setTimeout } from "node:timers/promises";
import { tokenSessionHeader, type SocialProvider } from "@quintal/auth/contracts";
import type { AccountEmail } from "@quintal/auth/server";
import type { PlanPeriod, Store } from "@quintal/subscriptions/contracts";
import type { SocialIdentity } from "@quintal/auth/client/local";
import { authenticatorCode } from "@quintal/auth/testing";
import { freshSubscription, subscriptionStore } from "@quintal/subscriptions/server";
import type { JobServices } from "@quintal/server";
import type { testServer } from "@quintal/server/testing";
import { sandboxPassword } from "./address.pure.ts";
import type { Sandbox } from "./host.ts";
import { atProviderPages, providerPage } from "./provider-pages.ts";
import { sandboxIdentities } from "./identities.ts";

export interface Plan {
  readonly account?: string;
  readonly plan?: PlanPeriod | null;
  readonly trial?: boolean;
  readonly until?: string | null;
  readonly store?: Store;
}

export interface Beginning {
  readonly account?: string | null;
  readonly name?: string;
  readonly userAgent?: string;
  readonly otherDevices?: readonly { userAgent: string; lastActiveAt: string }[];
  readonly subscribed?: boolean;
  readonly subscribedThrough?: Store;
  readonly subscribedUntil?: string | null;
  readonly inFreeTrial?: boolean;
}

type Server = ReturnType<typeof testServer<JobServices["db"], never>>;

type SandboxServer = Pick<Server, "fetch" | "db" | "services" | "store" | "ai" | "lastEmail">;

function accountCommands(server: SandboxServer, authenticatorLink: () => string | undefined) {
  const { db, services, store, ai } = server;
  const { origin, now, revenueCat } = services;
  const subscriptions = { store: subscriptionStore(db), revenueCat, now };

  async function accountIds(email?: string) {
    const { results }: { results: { id: string; email: string }[] } = await db
      .prepare("SELECT id, email FROM user")
      .all();
    const chosen = results.filter((one) => email === undefined || one.email === email);
    if (email !== undefined && chosen.length === 0) {
      const emails = results.map((one) => one.email).join(", ");
      throw new Error(`There is no account ${email}. Use ${emails}.`);
    }
    return chosen.map(({ id }) => id);
  }

  async function enter(way: "sign-up" | "sign-in", email: string, name = "", userAgent = "") {
    const response = await server.fetch(`${origin}/api/auth/${way}/email`, {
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

  async function subscribe({ account, plan, trial = false, until = null, store: from }: Plan = {}) {
    if (account === undefined) store.subscribeEveryone = true;
    for (const id of await accountIds(account)) {
      store.subscribe(id, until, from, trial, plan ?? undefined);
      await freshSubscription(subscriptions, id);
    }
  }

  return {
    async begin({ account, name, userAgent, otherDevices = [], ...plan }: Beginning) {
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
      store.subscribeEveryone = plan.subscribed !== false;
      if (email !== null && plan.subscribed !== false) {
        await subscribe({
          account: email,
          store: plan.subscribedThrough,
          until: plan.subscribedUntil,
          trial: plan.inFreeTrial,
        });
      }
      return own?.session ?? null;
    },
    subscribe,
    async lapse({ account, hadPlan = true }: { account?: string; hadPlan?: boolean } = {}) {
      store.subscribeEveryone = false;
      for (const id of await accountIds(account)) {
        if (!hadPlan) {
          await db.prepare("DELETE FROM subscriptions WHERE account_id = ?").bind(id).run();
          store.subscribers.delete(id);
        }
        store.end(id);
        await freshSubscription(subscriptions, id);
      }
    },
    lastEmail: (email: string, kind: AccountEmail["kind"]) => server.lastEmail(email, kind) ?? null,
    async openLink(link: string) {
      await server.fetch(link, { redirect: "manual" });
    },
    async idToken(provider: SocialProvider, identity: SocialIdentity) {
      return (await sandboxIdentities()).idToken(provider, identity);
    },
    async authenticatorCode() {
      const link = authenticatorLink();
      if (!link) throw new Error("Nobody has turned on two-step sign-in here.");
      return authenticatorCode(link);
    },
    aiAnswer: (...answers: unknown[]) => ai.answer(...answers),
    aiBreakDown(broken: boolean) {
      ai.unreachable = broken;
    },
  };
}

export type SandboxCommands = ReturnType<typeof accountCommands>;

export function sandboxOf<Own extends Sandbox["commands"]>(
  server: SandboxServer & Pick<Server, "dispose">,
  own: Own,
) {
  let authenticatorLink: string | undefined;
  let milliseconds = 0;
  let broken = false;
  return {
    async fetch(request: Request) {
      if (milliseconds > 0) await setTimeout(milliseconds);
      if (broken) return new Response("Internal Server Error", { status: 500 });
      const response =
        (await providerPage(request)) ??
        (await atProviderPages(request, await server.fetch(request)));
      if (response.ok && new URL(request.url).pathname === "/api/auth/two-factor/enable") {
        const { totpURI } = (await response.clone().json()) as { totpURI?: string };
        authenticatorLink = totpURI;
      }
      return response;
    },
    dispose: () => server.dispose(),
    commands: {
      ...accountCommands(server, () => authenticatorLink),
      answerAfter(wait: number) {
        milliseconds = wait;
      },
      breakDown(down: boolean) {
        broken = down;
      },
      ...own,
    },
  } satisfies Sandbox;
}
