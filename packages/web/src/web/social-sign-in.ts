import type { AccountHooks } from "@quintal/auth/client";
import { socialProviders, type BrowserSignIn } from "@quintal/auth/contracts";
import type { AddSocialSignIn, SocialSignIn } from "@quintal/auth/web";
import { useRouterState, useSearch } from "@tanstack/react-router";
import { z } from "zod";
import { appPath } from "./return-to.ts";

export interface WayToProviders {
  leave: (address: string) => void;
  signInInBrowser?: BrowserSignIn | undefined;
}

export const addingSearch = {
  adding: z.enum(socialProviders).optional().catch(undefined),
  error: z.string().optional().catch(undefined),
};

const addingSchema = z.object(addingSearch);
const security = "/account?section=security";

export function webSocialSignIn({
  account,
  useWay,
  offered = true,
}: {
  account: AccountHooks;
  useWay: () => WayToProviders;
  offered?: boolean;
}) {
  function useSocialSignIn(next: string | undefined): SocialSignIn | undefined {
    const { leave, signInInBrowser } = useWay();
    const here = useRouterState({ select: (state) => state.location.publicHref });
    const link = account.useSocialSignInLink();
    if (!offered) return undefined;
    const start = { providers: socialProviders, returnTo: appPath(next ?? "/"), open: leave };
    return signInInBrowser
      ? { ...start, inBrowser: signInInBrowser }
      : { ...start, returnOnFailure: here, link };
  }

  function useAddSocial(): AddSocialSignIn | undefined {
    const { leave, signInInBrowser } = useWay();
    const { adding, error } = addingSchema.parse(useSearch({ strict: false }));
    if (!offered || signInInBrowser) return undefined;
    return {
      open: leave,
      returnTo: appPath(security),
      returnOnFailure: (provider) => appPath(`${security}&adding=${provider}`),
      refused: adding && { provider: adding, error: error ?? null },
    };
  }

  return { useSocialSignIn, useAddSocial };
}
