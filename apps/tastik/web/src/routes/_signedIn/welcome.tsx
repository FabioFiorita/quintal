import { createFileRoute, redirect } from "@tanstack/react-router";
import { OnboardingScreen } from "../../features/onboarding/screen.tsx";
import { firstScreen } from "../../features/paywall/entry.ts";

export const Route = createFileRoute("/_signedIn/welcome")({
  beforeLoad: async ({ context }) => {
    if ((await firstScreen(context)) !== "onboarding") throw redirect({ to: "/" });
  },
  component: OnboardingScreen,
  staticData: { screen: "onboarding" },
});
