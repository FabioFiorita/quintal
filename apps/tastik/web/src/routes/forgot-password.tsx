import { createFileRoute } from "@tanstack/react-router";
import { ForgotPasswordScreen } from "../features/password-reset/forgot-screen.tsx";

export const Route = createFileRoute("/forgot-password")({
  component: ForgotPasswordScreen,
  staticData: { screen: "forgot_password" },
});
