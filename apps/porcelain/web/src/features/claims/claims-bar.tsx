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
  detail: { topic, claims, project },
  desk,
}: {
  detail: TopicDetail;
  desk: Claims;
}) {
  const counts = useCounts();
  const { place } = usePlace();
  const sending = useSending(topic, claims, useLanguage());
  const toCheck = project.checker ? claimsToRead(claims).toCheck : [];
  if (!sending && toCheck.length === 0) return null;
  const waiting = sending?.waiting;
  return (
    <>
      {shownIn(place) === "claim" ? null : <CheckProblem desk={desk} />}
      {sending?.delivery ? <LastDelivery delivery={sending.delivery} /> : null}
      {sending?.error ? (
        <Notice>
          <Failure error={sending.error} />
        </Notice>
      ) : null}
      {waiting ? <p className="mr-auto font-medium whitespace-nowrap">{waiting}</p> : null}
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
    </>
  );
}

function LastDelivery({ delivery: { arrived, words, createdAt, copyText } }: { delivery: Sent }) {
  const { t } = useLanguage();
  const dates = useDates();
  return (
    <div className="flex w-full items-center gap-2" role="status">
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
