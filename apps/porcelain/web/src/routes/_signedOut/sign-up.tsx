import { createFileRoute } from "@tanstack/react-router";
import { SignUpPage } from "@/features/account/sign-in-pages.tsx";

export const Route = createFileRoute("/_signedOut/sign-up")({
  component: SignUpPage,
  staticData: { screen: "onboarding" },
});
