import type { StartingPoints } from "@quintal/api/client/local";
import { sandboxPassword } from "@quintal/api/sandbox/address";
import type { AccountClient } from "./account.ts";

export interface SignInSetup {
  readonly client: Pick<AccountClient, "signUp">;
  readonly signOut: () => Promise<void>;
}

export const signInStartingPoints = {
  "confirm-email": {
    group: "First run and sign-in",
    label: "Check your email",
    look: "Send the email again, say it's confirmed before it is, and use another email.",
    async open({ client, signOut }) {
      await signOut();
      await client.signUp({ email: "ana@example.com", password: sandboxPassword });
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
  "forgot-password": {
    group: "First run and sign-in",
    label: "Forgot password",
    look: "Ask for the link with a known and an unknown email: both get the same answer.",
    async open({ signOut }) {
      await signOut();
      return "/forgot-password";
    },
  },
} satisfies StartingPoints<SignInSetup>;
