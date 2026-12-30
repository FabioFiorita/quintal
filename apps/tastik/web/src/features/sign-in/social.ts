import { socialProviders } from "@quintal/auth/contracts";
import type { SocialSignIn } from "@quintal/auth/web";
import { useSocialSignInLink } from "@tastik/client";
import { useRouteContext, useRouterState } from "@tanstack/react-router";
import { appPath } from "../../return-to.ts";

export function useSocialSignIn(next: string | undefined): SocialSignIn {
  const { leave, signInInBrowser } = useRouteContext({ from: "__root__" });
  const here = useRouterState({ select: (state) => state.location.publicHref });
  const link = useSocialSignInLink();
  const returnTo = appPath(next ?? "/");
  if (signInInBrowser) {
    return { providers: socialProviders, returnTo, inBrowser: signInInBrowser, open: leave };
  }
  return { providers: socialProviders, returnTo, returnOnFailure: here, link, open: leave };
}
