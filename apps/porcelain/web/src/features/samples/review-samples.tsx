import { useSamplesInReview } from "@porcelain/client";
import type { ChangedFile, Sample, TopicDetail } from "@porcelain/contracts";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@quintal/ui/shadcn/collapsible";
import { Failure } from "@/features/loaded.tsx";
import { useUnfolded } from "@/features/topic/kept-place.ts";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { ChevronRightIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { ReadAt } from "./read-at.tsx";
import { SampleCard } from "./sample-card.tsx";

const foldKey = "samples";

export function ReviewSamples({
  detail: { topic },
  files,
}: {
  detail: TopicDetail;
  files: readonly ChangedFile[];
}) {
  const { t } = useLanguage();
  const { unfolded, fold } = useUnfolded(topic.id);
  const { place, show } = usePlace();
  const samples = useSamplesInReview(topic.id, files);
  if (!samples) return null;
  const { found, look, working, failed, error } = samples;
  const isOpen = unfolded.has(foldKey);
  const lookNow = () => {
    if (!isOpen) fold(foldKey);
    look();
  };
  const isCurrent = found?.headSha === topic.headSha;
  const open = ({ path, startLine, endLine }: Sample, wanted: string) =>
    show({
      path: wanted,
      ...(wanted === path && isCurrent ? { from: startLine, to: endLine } : {}),
    });
  return (
    <section aria-label={t("samples.title")} className="flex flex-col gap-2">
      {found && !working ? (
        <Collapsible open={isOpen} onOpenChange={() => fold(foldKey)}>
          <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg bg-sunk py-2 pr-3 pl-3 text-left transition-colors hover:bg-hover">
            <span className="shrink-0 font-medium">{t("samples.title")}</span>
            <span className="min-w-0 flex-1 truncate text-muted-foreground">
              {found.samples.map(({ part }) => part).join(", ")}
            </span>
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-aria-expanded:rotate-90"
            />
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-3 pt-3">
            {found.samples.length === 0 ? (
              <p className="px-3 text-muted-foreground">{t("samples.change.empty")}</p>
            ) : null}
            {found.samples.map((sample) => (
              <SampleCard
                key={`${sample.part} ${sample.path}`}
                sample={sample}
                open={place.path}
                onOpen={(path) => open(sample, path)}
              />
            ))}
            <ReadAt
              look={found}
              moved={isCurrent ? undefined : t("samples.change.moved")}
              again={lookNow}
            />
          </CollapsibleContent>
        </Collapsible>
      ) : (
        <div className="flex items-center gap-3 rounded-lg bg-sunk py-1.5 pr-1.5 pl-3">
          <p role="status" className="flex-1 text-pretty text-muted-foreground">
            {t(working ? "samples.working" : "samples.change.body")}
          </p>
          <Button compact loading={working} onClick={lookNow}>
            {t(failed ? "app.retry" : "samples.show")}
          </Button>
        </div>
      )}
      {failed ? <Notice>{error ? <Failure error={error} /> : t("samples.failed")}</Notice> : null}
    </section>
  );
}
