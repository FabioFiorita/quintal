import type { ReactNode } from "react";
import type { AccountHooks } from "../client/account-hooks.ts";
import type { SocialProvider } from "../contracts/schemas.ts";

export type AccountResult<Hook extends keyof AccountHooks> = ReturnType<AccountHooks[Hook]>;

export interface AddSocialSignIn {
  open: (url: string) => void;
  returnTo: string;
  returnOnFailure: (provider: SocialProvider) => string;
  refused?: { provider: SocialProvider; error: string | null } | undefined;
}

export interface AccountLinks {
  privacy?: string | undefined;
  terms?: string | undefined;
  support: string;
}

export interface OwnAccountSection<Own extends string> {
  id: Own;
  label: string;
  icon: ReactNode;
  panel: ReactNode;
}

export type AccountSection<Own extends string> = "profile" | "security" | Own;

export interface WebAccountApp<Own extends string> {
  links: AccountLinks;
  sections: readonly OwnAccountSection<Own>[];
  profile?: ReactNode;
  nameDetail?: string;
  addSocial?: AddSocialSignIn | undefined;
}
