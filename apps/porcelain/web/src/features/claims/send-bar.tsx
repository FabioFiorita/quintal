import { type Sent, useSending } from "@porcelain/client";
import type { TopicDetail } from "@porcelain/contracts";
import { useDates } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { CheckIcon, CircleAlertIcon, SendIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

export function SendBar({
  detail: { topic, claims },
}: {
  detail: Pick<TopicDetail, "topic" | "claims">;
}) {
  const bar = useSending(topic, claims, useLanguage());
  if (!bar) return null;
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t bg-sunk px-4 py-2.5 wide:px-5">
      {bar.delivery ? <LastDelivery delivery={bar.delivery} /> : null}
      {bar.error ? (
        <Notice>
          <Failure error={bar.error} />
        </Notice>
      ) : null}
      {bar.outdated ? <p className="text-amber-ink">{bar.outdated}</p> : null}
      {bar.waiting ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="flex-1 font-medium whitespace-nowrap">{bar.waiting}</p>
          <Button loading={bar.sending} onClick={bar.send}>
            <SendIcon aria-hidden="true" />
            {bar.sendWords}
          </Button>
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
