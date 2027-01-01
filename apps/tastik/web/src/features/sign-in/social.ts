import type { SignInFailed } from "@quintal/auth/contracts";
import { webSocialSignIn } from "@quintal/web";
import { tastik } from "@tastik/client";
import { useRouteContext } from "@tanstack/react-router";
import { useIntegrations } from "../../integrations/provider.ts";

export const { useSocialSignIn, useAddSocial } = webSocialSignIn({
  account: tastik,
  useWay: () => useRouteContext({ from: "__root__" }),
});

export function useSignInFailed() {
  const { analytics } = useIntegrations();
  return (failure: SignInFailed) => analytics.record("sign_in_failed", failure);
}
