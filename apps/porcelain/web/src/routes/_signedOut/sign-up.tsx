import { createFileRoute, redirect } from "@tanstack/react-router";
import { SignUpPage } from "@/features/account/sign-in-pages.tsx";

export const Route = createFileRoute("/_signedOut/sign-up")({
  beforeLoad: ({ search }) => {
    if (!search.next || search.next === "/") throw redirect({ to: "/welcome", replace: true });
  },
  component: SignUpPage,
  staticData: { screen: "onboarding" },
});
