import { ForgotPasswordScreen as SharedForgotPasswordScreen } from "@quintal/auth/web";
import { useRequestPasswordReset } from "@tastik/client";
import { accountPages } from "../sign-in/pages.tsx";

export function ForgotPasswordScreen() {
  return (
    <SharedForgotPasswordScreen
      pages={accountPages}
      requestPasswordReset={useRequestPasswordReset()}
    />
  );
}
