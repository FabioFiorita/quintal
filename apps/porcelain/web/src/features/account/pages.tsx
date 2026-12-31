import type { AccountPageLinkProps, AccountPages } from "@quintal/auth/web";
import { Link, useSearch } from "@tanstack/react-router";
import { Frame } from "@/features/frame.tsx";

const AccountLink = ({ to, className, children }: AccountPageLinkProps) => {
  const { next } = useSearch({ strict: false });
  return (
    <Link
      to={to === "signIn" ? "/sign-in" : "/forgot-password"}
      search={{ next }}
      className={className}
    >
      {children}
    </Link>
  );
};

export const accountPages: AccountPages = { Page: Frame, Link: AccountLink };
