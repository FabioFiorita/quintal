import { createFileRoute, redirect } from "@tanstack/react-router";
import { OnboardingScreen } from "../features/onboarding/screen.tsx";
import { firstScreen, unconfirmedScreen } from "../features/paywall/entry.ts";
import { currentSession } from "../features/verify-email/session.ts";
import { invitedSearch, invitedWelcome } from "../invited.ts";

export const Route = createFileRoute("/welcome")({
  validateSearch: invitedSearch,
  beforeLoad: async ({ context, search }) => {
    const session = await currentSession(context);
    if (!session) return { firstRunAccount: "none" as const };
    if (!session.account.emailVerified) {
      if ((await unconfirmedScreen(context)) !== "onboarding") {
        throw redirect({
          to: "/verify-email",
          search: { next: search.invited ? invitedWelcome : "/welcome" },
        });
      }
      return { firstRunAccount: "unconfirmed" as const };
    }
    if ((await firstScreen(context)) !== "onboarding") throw redirect({ to: "/", search });
    return { firstRunAccount: "ready" as const };
  },
  preload: false,
  loader: ({ context }) => context.onboarding.saved(),
  component: OnboardingScreen,
  staticData: { screen: "onboarding" },
});
