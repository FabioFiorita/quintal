import { asking } from "@quintal/api/sandbox/client";
import {
  connectSandbox as connectAccounts,
  joinSandbox as joinAccounts,
  openSandbox as openAccounts,
  type ConnectOptions,
  type Reach,
  type SandboxOptions as AccountOptions,
} from "@quintal/auth/sandbox/client";
import type { AccountClient } from "@quintal/auth/client";
import type { Beginning, Plan, PlanCommands } from "./commands.ts";

export type { Reach } from "@quintal/auth/sandbox/client";
export type { Beginning, Plan } from "./commands.ts";

type SignedIn = Pick<
  ReturnType<typeof connectAccounts<AccountClient, unknown>>,
  "signedInEmail"
> & { readonly place: { readonly host: string; readonly fetch: typeof fetch } };

function withPlans<Sandbox extends SignedIn>(sandbox: Sandbox) {
  const ask = asking<PlanCommands>(sandbox.place);
  return {
    ...sandbox,
    subscribe: async (plan?: Plan) =>
      ask("subscribe", { account: await sandbox.signedInEmail(), ...plan }),
    lapse: async (before?: { hadPlan?: boolean }) =>
      ask("lapse", { account: await sandbox.signedInEmail(), ...before }),
    ai: {
      answer: (...answers: unknown[]) => ask("aiAnswer", ...answers),
      breakDown: (broken: boolean) => ask("aiBreakDown", broken),
    },
  };
}

export type SandboxOptions<Client> = AccountOptions<Client, Beginning>;

export function connectSandbox<Client extends AccountClient, Own>(options: ConnectOptions<Client>) {
  return withPlans(connectAccounts<Client, Own>(options));
}

export async function joinSandbox<Client extends AccountClient, Own>(
  place: ConnectOptions<Client> & Reach,
  beginning: Beginning,
) {
  return withPlans(await joinAccounts<Client, Own, Beginning>(place, beginning));
}

export async function openSandbox<Client extends AccountClient, Own>(
  options: SandboxOptions<Client>,
) {
  return withPlans(await openAccounts<Client, Own, Beginning>(options));
}
