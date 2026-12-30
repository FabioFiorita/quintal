import type { StartingPoints } from "@quintal/api/client/local";
import type { AccountClient } from "@quintal/auth/client";
import type { PlanPeriod } from "../contracts/codes.pure.ts";

export interface SamplePlan {
  readonly plan?: PlanPeriod | null;
  readonly trial?: boolean;
  readonly until?: string | null;
}

interface Setup {
  readonly client: Pick<AccountClient, "signUp" | "setUpTwoFactor" | "confirmTwoFactor"> & {
    subscribe(plan?: SamplePlan): unknown;
    authenticatorCode(): Promise<string>;
  };
  readonly signOut: () => Promise<void>;
}

const password = "a-local-password";
const week = 7 * 86_400_000;

export const accountStartingPoints = {
  "confirm-email": {
    group: "First run and sign-in",
    label: "Check your email",
    look: "Send the email again, say it's confirmed before it is, and use another email.",
    async open({ client, signOut }) {
      await signOut();
      await client.signUp({ email: "ana@example.com", password });
    },
  },
  "sign-in": {
    group: "First run and sign-in",
    label: "Sign in",
    look: "you@example.com with a-local-password. Try a wrong password first.",
    async open({ signOut }) {
      await signOut();
      return "/sign-in";
    },
  },
  "sign-in-two-step": {
    group: "First run and sign-in",
    label: "Sign in with two steps",
    look: "you@example.com with a-local-password, then the code `ask authenticatorCode` prints. Try a wrong one first.",
    async open({ client, signOut }) {
      await client.setUpTwoFactor({ password });
      await client.confirmTwoFactor({
        code: await client.authenticatorCode(),
      });
      await signOut();
      return "/sign-in";
    },
  },
  "forgot-password": {
    group: "First run and sign-in",
    label: "Forgot password",
    look: "Ask for the link with a known and an unknown email: both get the same answer.",
    async open({ signOut }) {
      await signOut();
      return "/forgot-password";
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
