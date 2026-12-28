import type { TranslationKey } from "@porcelain/i18n";
import type { ReactNode } from "react";
import { useLanguage } from "@/language.tsx";

export function Section({
  title,
  body,
  children,
}: {
  title: TranslationKey;
  body: TranslationKey;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <section
      aria-label={t(title)}
      className="grid gap-x-10 gap-y-4 py-8 wide:grid-cols-[14rem_minmax(0,1fr)]"
    >
      <div>
        <h2 className="text-base font-semibold">{t(title)}</h2>
        <p className="mt-1 text-pretty text-muted-foreground">{t(body)}</p>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

export const Panel = ({ children }: { children: ReactNode }) => (
  <div className="divide-y rounded-xl border bg-raised">{children}</div>
);

export function Line({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2.5">
      <span className="font-medium">{label}</span>
      <span className="flex items-center gap-2 text-muted-foreground">{children}</span>
    </div>
  );
}
