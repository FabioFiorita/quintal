import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordPage } from "@/features/account/sign-in-pages.tsx";

export const Route = createFileRoute("/_signedOut/forgot-password")({
  component: ForgotPasswordPage,
  staticData: { screen: "forgot_password" },
});
