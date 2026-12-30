import { setTimeout } from "node:timers/promises";
import type { Sandbox } from "@quintal/api/sandbox/host";
import { accountSandbox, type SandboxPerson } from "@quintal/auth/sandbox";
import type { JobServices } from "@quintal/server";
import type { testServer } from "@quintal/server/testing";
import type { SamplePlan } from "@quintal/subscriptions/client/starting-points";
import type { Store } from "@quintal/subscriptions/contracts";
import { freshSubscription, subscriptionStore } from "@quintal/subscriptions/server";

export interface Plan extends SamplePlan {
  readonly account?: string;
  readonly store?: Store;
}

export interface Beginning extends SandboxPerson {
  readonly subscribed?: boolean;
  readonly subscribedThrough?: Store;
  readonly subscribedUntil?: string | null;
  readonly inFreeTrial?: boolean;
}

type Server = ReturnType<typeof testServer<JobServices["db"], never>>;

type SandboxServer = Pick<
  Server,
  "origin" | "fetch" | "db" | "services" | "store" | "ai" | "lastEmail"
>;

function planCommands({ db, services: { now, revenueCat }, store, ai }: SandboxServer) {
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

  return {
    async subscribe({ account, plan, trial = false, until = null, store: from }: Plan = {}) {
      if (account === undefined) store.subscribeEveryone = true;
      for (const id of await accountIds(account)) {
        store.subscribe(id, until, from, trial, plan ?? undefined);
        await freshSubscription(subscriptions, id);
      }
    },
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
    aiAnswer: (...answers: unknown[]) => ai.answer(...answers),
    aiBreakDown(broken: boolean) {
      ai.unreachable = broken;
    },
  };
}

export type PlanCommands = ReturnType<typeof planCommands>;

export function sandboxOf<Own extends Sandbox["commands"]>(
  server: SandboxServer & Pick<Server, "dispose">,
  own: Own,
) {
  const accounts = accountSandbox(server);
  const plans = planCommands(server);
  let milliseconds = 0;
  let broken = false;
  return {
    async fetch(request: Request) {
      if (milliseconds > 0) await setTimeout(milliseconds);
      if (broken) return new Response("Internal Server Error", { status: 500 });
      return accounts.fetch(request);
    },
    dispose: () => server.dispose(),
    commands: {
      ...accounts.commands,
      ...plans,
      async begin({
        subscribed = true,
        subscribedThrough,
        subscribedUntil,
        inFreeTrial,
        ...person
      }: Beginning) {
        const session = await accounts.commands.begin(person);
        server.store.subscribeEveryone = subscribed;
        if (person.account !== null && subscribed) {
          await plans.subscribe({
            account: person.account ?? "you@example.com",
            store: subscribedThrough,
            until: subscribedUntil,
            trial: inFreeTrial,
          });
        }
        return session;
      },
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
