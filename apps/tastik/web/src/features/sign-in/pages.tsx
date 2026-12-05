import type { AccountPageLinkProps, AccountPages } from "@quintal/auth/web";
import { TastikApiError } from "@tastik/client";
import { Link, useSearch } from "@tanstack/react-router";
import { AppPage } from "../../app-page.tsx";
import { useLanguage } from "../../language.tsx";
import { accountFailure } from "./failure.ts";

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
    <Link to={to === "signUp" ? "/sign-up" : "/sign-in"} search={{ next }} className={className}>
      {children}
    </Link>
  );
}

export function useAccountPages(): AccountPages {
  const { t } = useLanguage();
  return {
    product: {
      translate: (key, values) => t(key, values),
      failure: (error) => ({
        code: error instanceof TastikApiError ? error.body.error : undefined,
        message: t(accountFailure(error)),
      }),
    },
    Page: AppPage,
    Link: AccountPageLink,
  };
}
