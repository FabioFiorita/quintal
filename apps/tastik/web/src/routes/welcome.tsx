import { createFileRoute, redirect } from "@tanstack/react-router";
import { OnboardingScreen } from "../features/onboarding/screen.tsx";
import { firstScreen, unconfirmedScreen } from "../features/paywall/entry.ts";
import { currentSession } from "../features/verify-email/session.ts";
import { invitedSearch } from "../invited.ts";

export const Route = createFileRoute("/welcome")({
  validateSearch: invitedSearch,
  beforeLoad: async ({ context }) => {
    const session = await currentSession(context);
    if (!session) return { firstRunAccount: "none" as const };
    if (!session.account.emailVerified) {
      if ((await unconfirmedScreen(context)) !== "onboarding") {
        throw redirect({ to: "/verify-email", search: { next: "/welcome" } });
      }
      return { firstRunAccount: "unconfirmed" as const };
    }
    if ((await firstScreen(context)) !== "onboarding") throw redirect({ to: "/" });
    return { firstRunAccount: "ready" as const };
  },
  preload: false,
  loader: ({ context }) => context.onboarding.saved(),
  component: OnboardingScreen,
  staticData: { screen: "onboarding" },
});
