"use client";

import type { Locale } from "@porcelain/i18n";
import { HowItGoes, LanguageProvider } from "@porcelain/web/try-review";

export function Steps({ locale }: { locale: Locale }) {
  return (
    <LanguageProvider locale={locale}>
      <HowItGoes answers={{}} />
    </LanguageProvider>
  );
}
