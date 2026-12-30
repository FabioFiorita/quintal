import { tokenSessionHeader, type SocialProvider } from "@quintal/auth/contracts";
import type { AccountEmail } from "@quintal/auth/server";
import type { PlanPeriod, Store } from "@quintal/subscriptions/contracts";
import type { SocialIdentity } from "@quintal/auth/client/local";
import { freshSubscription, subscriptionStore } from "@quintal/subscriptions/server";
import type { JobServices } from "@quintal/server";
import type { testServer } from "@quintal/server/testing";
import { sandboxIdentities } from "./identities.ts";

const sandboxPassword = "a-local-password";

export interface Plan {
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

export function sandboxCommands(
  server: Pick<Server, "fetch" | "db" | "services" | "store" | "ai" | "lastEmail">,
) {
  const { db, services, store, ai } = server;
  const { origin, now, revenueCat } = services;
  const subscriptions = { store: subscriptionStore(db), revenueCat, now };

  async function accountIds() {
    const { results }: { results: { id: string }[] } = await db
      .prepare("SELECT id FROM user")
      .all();
    return results.map(({ id }) => id);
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

  async function subscribe({ plan, trial = false, until = null, store: from }: Plan = {}) {
    store.subscribeEveryone = true;
    for (const id of await accountIds()) {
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
      if (plan.subscribed === false) store.subscribeEveryone = false;
      else {
        await subscribe({
          store: plan.subscribedThrough,
          until: plan.subscribedUntil,
          trial: plan.inFreeTrial,
        });
      }
      return own?.session ?? null;
    },
    subscribe,
    async lapse({ hadPlan = true }: { hadPlan?: boolean } = {}) {
      store.subscribeEveryone = false;
      for (const id of await accountIds()) {
        if (!hadPlan) await db.prepare("DELETE FROM subscriptions").run();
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
    aiAnswer: (...answers: unknown[]) => ai.answer(...answers),
    aiBreakDown(broken: boolean) {
      ai.unreachable = broken;
    },
  };
}
