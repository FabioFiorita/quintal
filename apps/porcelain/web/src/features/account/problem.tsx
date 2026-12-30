import { accountFailureWord } from "@porcelain/client";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";
import { Notice } from "@/ui/notice.tsx";

export function Problem({ error, action }: { error: unknown; action?: ReactNode }) {
  const { t } = useLanguage();
  return <Notice action={action}>{t(accountFailureWord(error))}</Notice>;
}
