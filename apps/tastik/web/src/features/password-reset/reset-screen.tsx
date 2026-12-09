import { ResetPasswordScreen as SharedResetPasswordScreen } from "@quintal/auth/web";
import { useResetPassword } from "@tastik/client";
import { appLink } from "@tastik/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { useAccountPages } from "../sign-in/pages.tsx";

const route = getRouteApi("/reset-password");

export function ResetPasswordScreen() {
  const { token } = route.useSearch();
  return (
    <SharedResetPasswordScreen
      pages={useAccountPages()}
      token={token}
      resetPassword={useResetPassword()}
      appLink={appLink}
      userAgent={navigator.userAgent}
    />
  );
}
