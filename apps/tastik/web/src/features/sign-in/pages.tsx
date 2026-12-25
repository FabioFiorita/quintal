import type { AccountPageLinkProps, AccountPages } from "@quintal/auth/web";
import { Link, useSearch } from "@tanstack/react-router";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { accountProblem } from "./failure.ts";

function AccountPageLink({ to, className, children }: AccountPageLinkProps) {
  const { next } = useSearch({ strict: false });
  if (to === "forgotPassword") {
    return (
      <Link to="/forgot-password" className={className}>
        {children}
      </Link>
    );
  }
  return (
    <Link to="/sign-in" search={{ next }} className={className}>
      {children}
    </Link>
  );
}

export function useAccountPages(): AccountPages {
  const { t } = useLanguage();
  return {
    product: {
      translate: (key, values) => t(key, values),
      problem: (error) => accountProblem(t, error),
    },
    Page: AppPage,
    Link: AccountPageLink,
  };
}
