import type { SocialSignIn } from "@quintal/auth/web";
import { useSocialSignInLink } from "@tastik/client";
import { useRouteContext, useRouterState } from "@tanstack/react-router";
import { appPath } from "../../return-to.ts";

export function useSocialSignIn(next: string | undefined): SocialSignIn | undefined {
  const { leave, signInProviders, signInInBrowser } = useRouteContext({ from: "__root__" });
  const here = useRouterState({ select: (state) => state.location.publicHref });
  const link = useSocialSignInLink();
  if (signInProviders.length === 0) return undefined;
  const returnTo = appPath(next ?? "/");
  if (signInInBrowser) {
    return { providers: signInProviders, returnTo, inBrowser: signInInBrowser, open: leave };
  }
  return { providers: signInProviders, returnTo, returnOnFailure: here, link, open: leave };
}
