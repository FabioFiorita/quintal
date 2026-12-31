import { createFileRoute } from "@tanstack/react-router";
import { SignInPage } from "@/features/account/sign-in-pages.tsx";

export const Route = createFileRoute("/_signedOut/sign-in")({
  component: SignInPage,
  staticData: { screen: "sign_in" },
});
