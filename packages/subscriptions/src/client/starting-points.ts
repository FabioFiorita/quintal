import type { StartingPoints } from "@quintal/api/client/local";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import type { AccountClient } from "@quintal/auth/client";
import { signInStartingPoints, type SignInSetup } from "@quintal/auth/client/starting-points";
import type { PlanPeriod } from "../contracts/codes.pure.ts";

export interface SamplePlan {
  readonly plan?: PlanPeriod | null;
  readonly trial?: boolean;
  readonly until?: string | null;
}

interface Setup extends SignInSetup {
  readonly client: Pick<AccountClient, "signUp" | "setUpTwoFactor" | "confirmTwoFactor"> & {
    subscribe(plan?: SamplePlan): unknown;
    authenticatorCode(): Promise<string>;
  };
}

const week = 7 * 86_400_000;

export const accountStartingPoints = {
  ...signInStartingPoints,
  "sign-in-two-step": {
    group: "First run and sign-in",
    label: "Sign in with two steps",
    look: "you@example.com with a-local-password, then the code `ask authenticatorCode` prints. Try a wrong one first.",
    async open({ client, signOut }) {
      await client.setUpTwoFactor({ password: sandboxPassword });
      await client.confirmTwoFactor({
        code: await client.authenticatorCode(),
      });
      await signOut();
      return "/sign-in";
    },
  },
  "manage-subscription": {
    group: "Subscription",
    label: "Manage a free week",
    look: "Settings shows the plan, when the free week ends, and a way to manage it.",
    async open({ client }) {
      await client.subscribe({
        plan: "yearly",
        trial: true,
        until: new Date(Date.now() + week).toISOString(),
      });
      return "/account?section=subscription";
    },
  },
} satisfies StartingPoints<Setup>;
