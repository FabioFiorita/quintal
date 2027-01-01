import type { Made } from "@porcelain/client";
import { useLanguage } from "@/language.tsx";

export function MadeAt({ made: { revision, when, earlier } }: { made: Made }) {
  const { t } = useLanguage();
  return (
    <p className="flex shrink-0 flex-wrap gap-x-4 gap-y-0.5 border-b bg-sunk px-4 py-1.5 text-xs text-muted-foreground">
      {revision ? <span>{revision}</span> : null}
      <span>{when}</span>
      {earlier ? <span className="text-amber-ink">{t("briefing.earlier")}</span> : null}
    </p>
  );
}
