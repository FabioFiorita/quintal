import { claimsToRead, type Sent, useSending } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useCounts, useDates } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { shownIn, usePlace } from "@/features/topic/place.ts";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { CheckIcon, CircleAlertIcon, RefreshCwIcon, SendIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";
import { CheckProblem } from "./check-problem.tsx";
import type { Claims } from "./use-claims.ts";

export function ClaimsBar({
  detail: { topic, claims },
  desk,
}: {
  detail: TopicDetail;
  desk: Claims;
}) {
  const counts = useCounts();
  const { place } = usePlace();
  const sending = useSending(topic, claims, useLanguage());
  const { toCheck } = claimsToRead(claims);
  if (!sending && toCheck.length === 0) return null;
  const waiting = sending?.waiting;
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t bg-sunk px-4 py-2.5 wide:px-5">
      {shownIn(place) === "claim" ? null : <CheckProblem desk={desk} />}
      {sending?.delivery ? <LastDelivery delivery={sending.delivery} /> : null}
      {sending?.error ? (
        <Notice>
          <Failure error={sending.error} />
        </Notice>
      ) : null}
      {waiting || toCheck.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="flex-auto font-medium whitespace-nowrap">
            {waiting ?? counts.notChecked(toCheck.length)}
          </p>
          <div className="ml-auto flex flex-wrap gap-2 max-wide:flex-auto max-wide:*:flex-auto">
            {toCheck.length > 0 ? (
              <Button
                loading={toCheck.every((id) => desk.checking.has(id))}
                onClick={() => desk.check(toCheck)}
              >
                <RefreshCwIcon aria-hidden="true" />
                {counts.check(toCheck.length)}
              </Button>
            ) : null}
            {sending && waiting ? (
              <Button variant="default" loading={sending.sending} onClick={sending.send}>
                <SendIcon aria-hidden="true" />
                {sending.sendWords}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function LastDelivery({ delivery: { arrived, words, createdAt, copyText } }: { delivery: Sent }) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <div className="flex items-center gap-2" role="status">
      {arrived ? (
        <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-celadon-ink" />
      ) : (
        <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-amber-ink" />
      )}
      <p className="flex-1">
        {words} <span className="text-xs text-muted-foreground">{dates.moment(createdAt)}</span>
      </p>
      <CopyButton text={copyText} copy={t("send.copy")} copied={t("send.copied")} />
    </div>
  );
}
