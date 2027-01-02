import { type FinderState, usePatternFinder } from "@porcelain/client";
import type { PatternsOfProject, Reading } from "@porcelain/contracts";
import { useState } from "react";
import { Ask } from "@/features/ask.tsx";
import { useDates } from "@/features/counts.ts";
import { useWide } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { ChevronLeftIcon, RefreshCwIcon } from "@/ui/icons.ts";
import { Comparison } from "./comparison.tsx";
import { Finding } from "./finding.tsx";
import { PatternList } from "./pattern-list.tsx";
import { usePatternsPlace } from "./place.ts";

export function Area({
  area,
  name,
  found,
}: {
  area: string;
  name: string;
  found: PatternsOfProject;
}) {
  const language = useLanguage();
  const { t } = language;
  const wide = useWide();
  const { projectId, pattern: chosen } = usePatternsPlace();
  const { find, stateOf } = usePatternFinder(language, projectId, found);
  const state = stateOf(area);
  const reading = found.readings.find((one) => one.area === area);
  const open = reading?.patterns[chosen ?? 0];
  const comparison =
    reading && open && (wide || chosen !== undefined) ? (
      <Comparison key={`${reading.readAt} ${chosen}`} reading={reading} pattern={open} />
    ) : null;
  if (!wide && comparison) return comparison;
  return (
    <div className="flex h-full flex-col">
      <AreaHeader
        name={name}
        reading={reading}
        moved={reading !== undefined && reading.headSha !== found.headSha}
        again={state.working ? undefined : () => find(area)}
      />
      {reading && state.isQuiet ? null : (
        <Asking state={state} asksFirst={!reading} onFind={() => find(area)} />
      )}
      {reading ? (
        reading.patterns.length === 0 ? (
          <p className="px-4 py-4 text-pretty text-muted-foreground wide:px-5">
            {t("patterns.empty")}
          </p>
        ) : (
          <div className="grid min-h-0 flex-1 wide:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] wide:border-t">
            <PatternList reading={reading} />
            {comparison ? <div className="min-h-0 border-l">{comparison}</div> : null}
          </div>
        )
      ) : null}
    </div>
  );
}

function Asking({
  state,
  asksFirst,
  onFind,
}: {
  state: FinderState;
  asksFirst: boolean;
  onFind: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="flex shrink-0 flex-col items-start gap-4 px-4 py-4 wide:px-5">
      <Finding state={state} words={t("patterns.working")} onRetry={onFind} />
      {asksFirst && state.isQuiet ? (
        <>
          <p className="max-w-[64ch] text-pretty text-muted-foreground">{t("patterns.cost")}</p>
          <Button variant="default" onClick={onFind}>
            {t("patterns.find")}
          </Button>
        </>
      ) : null}
    </div>
  );
}

function AreaHeader({
  name,
  reading,
  moved,
  again,
}: {
  name: string;
  reading: Reading | undefined;
  moved: boolean;
  again: (() => void) | undefined;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const { openStart } = usePatternsPlace();
  const [asking, ask] = useState(false);
  return (
    <header className="flex min-h-12 shrink-0 items-center gap-2 px-3 py-2">
      <IconButton label={t("patterns.back")} onClick={openStart}>
        <ChevronLeftIcon />
      </IconButton>
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3">
        <h2 className="font-semibold text-pretty wrap-anywhere">{name}</h2>
        {reading ? (
          <p className="text-xs text-pretty text-muted-foreground">
            {t("patterns.at", {
              sha: reading.headSha.slice(0, 9),
              when: dates.day(reading.readAt),
            })}
            {moved ? `. ${t("patterns.moved")}` : null}
          </p>
        ) : null}
      </div>
      {reading && again ? (
        <Button compact variant="ghost" onClick={() => ask(true)}>
          <RefreshCwIcon aria-hidden="true" />
          {t("patterns.again")}
        </Button>
      ) : null}
      <Ask
        open={asking}
        onOpenChange={ask}
        title={t("patterns.again.ask", { area: name })}
        body={t("patterns.cost")}
        problem={null}
      >
        <Button
          variant="default"
          onClick={() => {
            ask(false);
            again?.();
          }}
        >
          {t("patterns.again")}
        </Button>
      </Ask>
    </header>
  );
}
