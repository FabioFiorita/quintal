import type { ProjectSamples } from "@porcelain/contracts";
import { useDates } from "@/features/counts.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { RefreshCwIcon } from "@/ui/icons.ts";

export function ReadAt({
  look: { headSha, lookedAt },
  moved,
  again,
}: {
  look: ProjectSamples;
  moved: string | undefined;
  again: () => void;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <p className="flex-1 text-pretty">
        {t("samples.at", { sha: headSha.slice(0, 9), when: dates.day(lookedAt) })}
        {moved ? ` ${moved}` : null}
      </p>
      <Button compact variant="ghost" onClick={again}>
        <RefreshCwIcon aria-hidden="true" />
        {t("samples.again")}
      </Button>
    </div>
  );
}
