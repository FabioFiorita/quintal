import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/ui/icons.ts";
import { Key } from "@/ui/key-hint.tsx";
import { Notice } from "@/ui/notice.tsx";
import type { useReview } from "./use-review.ts";

export function ReviewBar({
  review: { open, left, problem, previous, next, toggle },
}: {
  review: ReturnType<typeof useReview>;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const { view } = usePlace();
  if (!open) return null;
  const { reviewed } = open;
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t bg-sunk px-3 py-2.5 wide:px-4">
      {problem ? (
        <Notice>
          <Failure error={problem} />
        </Notice>
      ) : null}
      <div className="flex items-center gap-1">
        <IconButton label={t("changes.previous")} disabled={!previous} onClick={previous}>
          <ChevronLeftIcon />
        </IconButton>
        <IconButton label={t("changes.next")} disabled={!next} onClick={next}>
          <ChevronRightIcon />
        </IconButton>
        <p className="flex-1 pl-2 text-muted-foreground tabular-nums">
          {left === 0 ? t("changes.allReviewed") : counts.leftHere(left)}
        </p>
        <Button variant={reviewed ? "outline" : "default"} onClick={toggle}>
          <CheckIcon aria-hidden="true" />
          {t(reviewed ? "changes.unmark" : "changes.mark")}
          {view === "changes" ? <Key>R</Key> : null}
        </Button>
      </div>
    </div>
  );
}
