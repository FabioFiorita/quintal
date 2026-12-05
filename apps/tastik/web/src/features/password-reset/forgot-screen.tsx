import { ForgotPasswordScreen as SharedForgotPasswordScreen } from "@quintal/auth/web";
import { useRequestPasswordReset } from "@tastik/client";
import { useAccountPages } from "../sign-in/pages.tsx";

export function ForgotPasswordScreen() {
  return (
    <SharedForgotPasswordScreen
      pages={useAccountPages()}
      requestPasswordReset={useRequestPasswordReset()}
    />
  );
}
