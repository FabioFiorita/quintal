import type { ReactNode } from "react";

export type AccountPageName = "signIn" | "forgotPassword";

export interface AccountPageLinkProps {
  to: AccountPageName;
  className: string;
  children: ReactNode;
}

export interface AccountPages {
  Page: (props: { title: string; children: ReactNode }) => ReactNode;
  Link: (props: AccountPageLinkProps) => ReactNode;
}
