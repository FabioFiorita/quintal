import { useCounts } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useTwoPanes } from "@/features/topic/panes.ts";
import { useLanguage } from "@/language.tsx";
import { Button, IconButton } from "@/ui/button.tsx";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/ui/icons.ts";
import { Key } from "@/ui/key-hint.tsx";
import { Notice } from "@/ui/notice.tsx";
import type { Review } from "./use-review.ts";

export function ReviewBar({ review }: { review: Review }) {
  const { t } = useLanguage();
  const counts = useCounts();
  const beside = useTwoPanes();
  const { open, left, words, problem, previous, next, toggle, finishGroup } = review;
  if (!open) return null;
  const { reviewed } = open;
  const marksGroup = review.byChange && finishGroup !== undefined;
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t bg-sunk px-3 py-2.5 wide:px-4">
      {problem ? (
        <Notice>
          <Failure error={problem} />
        </Notice>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
        <IconButton
          label={t("changes.previous")}
          tooltip={`${t("changes.previous")} (K)`}
          disabled={!previous}
          onClick={previous}
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          label={t("changes.next")}
          tooltip={`${t("changes.next")} (J)`}
          disabled={!next}
          onClick={next}
        >
          <ChevronRightIcon />
        </IconButton>
        {beside ? null : (
          <p className="grow pl-2 whitespace-nowrap text-muted-foreground tabular-nums">
            {left === 0 ? words.left : counts.leftHere(left)}
          </p>
        )}
        <div className="ml-auto flex gap-2 max-wide:w-full max-wide:flex-wrap max-wide:*:grow">
          <Button variant={reviewed || marksGroup ? "outline" : "default"} onClick={toggle}>
            {t(reviewed ? "changes.unmark" : "changes.mark")}
            <Key>R</Key>
          </Button>
          {marksGroup ? (
            <Button variant="default" onClick={finishGroup}>
              <CheckIcon aria-hidden="true" />
              {t("changes.group.mark")}
              <Key>G</Key>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
