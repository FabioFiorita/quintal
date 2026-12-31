import type { AccountPageLinkProps, AccountPages } from "@quintal/auth/web";
import { Link, useSearch } from "@tanstack/react-router";
import { AppPage } from "../../app-page.tsx";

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

export const accountPages: AccountPages = { Page: AppPage, Link: AccountPageLink };
