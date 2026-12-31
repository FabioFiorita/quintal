import { porcelainOnboarding } from "@porcelain/client";
import { reachedAccount } from "@quintal/onboarding/contracts";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { currentSession } from "@/features/account/current-session.ts";
import { WelcomePage } from "@/features/onboarding/welcome-page.tsx";

export const Route = createFileRoute("/welcome")({
  beforeLoad: async ({ context }) => {
    const session = await currentSession(context);
    if (!session) return { firstRunAccount: "none" as const };
    if (!reachedAccount(porcelainOnboarding, await context.onboarding.saved())) {
      throw redirect({ to: "/", replace: true });
    }
    return {
      firstRunAccount: session.account.emailVerified
        ? ("ready" as const)
        : ("unconfirmed" as const),
    };
  },
  loader: ({ context }) => context.onboarding.saved(),
  component: WelcomePage,
  staticData: { screen: "onboarding" },
});
