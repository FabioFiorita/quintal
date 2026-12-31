import { schemeOn } from "@quintal/auth/contracts";
import { ResetPasswordScreen as SharedResetPasswordScreen } from "@quintal/auth/web";
import { useResetPassword } from "@tastik/client";
import { appSchemes } from "@tastik/contracts";
import { getRouteApi } from "@tanstack/react-router";
import { accountPages } from "../sign-in/pages.tsx";

const route = getRouteApi("/reset-password");

export function ResetPasswordScreen() {
  const { token } = route.useSearch();
  return (
    <SharedResetPasswordScreen
      pages={accountPages}
      token={token}
      resetPassword={useResetPassword()}
      appLink={`${schemeOn(appSchemes, location.href)}://`}
      userAgent={navigator.userAgent}
    />
  );
}
