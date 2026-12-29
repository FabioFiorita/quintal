import { accountFailureWord, refusedWith } from "@porcelain/client/account";
import { Navigate, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Notice } from "@/ui/notice.tsx";

export function Problem({ error, action }: { error: unknown; action?: ReactNode }) {
  const { t } = useLanguage();
  const { href } = useLocation();
  if (refusedWith(error, "not_signed_in")) {
    return <Navigate to="/sign-in" search={{ next: href, ended: true }} replace />;
  }
  return <Notice action={action}>{t(accountFailureWord(error))}</Notice>;
}
