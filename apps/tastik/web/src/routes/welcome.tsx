import { createFileRoute, redirect } from "@tanstack/react-router";
import { OnboardingScreen } from "../features/onboarding/screen.tsx";
import { firstScreen } from "../features/paywall/entry.ts";
import { currentSession } from "../features/verify-email/session.ts";

export const Route = createFileRoute("/welcome")({
  beforeLoad: async ({ context }) => {
    const session = await currentSession(context);
    if (!session) return;
    if (!session.account.emailVerified) {
      throw redirect({ to: "/verify-email", search: { next: "/welcome" } });
    }
    if ((await firstScreen(context)) !== "onboarding") throw redirect({ to: "/" });
  },
  loader: ({ context }) => context.onboarding.saved(),
  component: OnboardingScreen,
  staticData: { screen: "onboarding" },
});
