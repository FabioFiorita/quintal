import type { ReactNode } from "react";
import type { WebAccountScreenProduct } from "./wording.ts";

export type AccountPageName = "signIn" | "signUp" | "forgotPassword";

export interface AccountPageLinkProps {
  to: AccountPageName;
  className: string;
  children: ReactNode;
}

export interface AccountPages {
  product: WebAccountScreenProduct;
  Page: (props: { title: string; children: ReactNode }) => ReactNode;
  Link: (props: AccountPageLinkProps) => ReactNode;
}
