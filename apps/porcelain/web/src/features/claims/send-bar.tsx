import { useDeliveries, useSend } from "@porcelain/client";
import {
  isOutdated,
  waitsToBeSent,
  type AgentTarget,
  type Delivery,
  type TopicDetail,
} from "@porcelain/contracts";
import { useCounts, useDates } from "@/features/counts.ts";
import { Failure } from "@/features/loaded.tsx";
import { useLanguage } from "@/language.tsx";
import { Button } from "@/ui/button.tsx";
import { CopyButton } from "@/ui/copy-button.tsx";
import { CheckIcon, CircleAlertIcon, SendIcon } from "@/ui/icons.ts";
import { Notice } from "@/ui/notice.tsx";

const agents: Record<AgentTarget["kind"], string | undefined> = {
  t3: "T3 Code",
  codex: "Codex",
  cli: "Porcelain CLI",
  copy: undefined,
};

export function SendBar({
  detail: { topic, claims },
}: {
  detail: Pick<TopicDetail, "topic" | "claims">;
}) {
  const { t } = useLanguage();
  const counts = useCounts();
  const send = useSend(topic.id);
  const { data: deliveries } = useDeliveries(topic.id);
  const waiting = claims.filter(waitsToBeSent).length;
  const outdated = claims.filter(isOutdated).length;
  const agent = agents[topic.agentTarget.kind];
  const [last] = deliveries ?? [];
  if (waiting === 0 && outdated === 0 && !last) return null;
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t bg-sunk px-4 py-2.5 wide:px-5">
      {last ? <LastDelivery delivery={last} agent={agent} /> : null}
      {send.isError ? (
        <Notice>
          <Failure error={send.error} />
        </Notice>
      ) : null}
      {outdated > 0 ? <p className="text-amber-ink">{counts.outdated(outdated)}</p> : null}
      {waiting > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="flex-1 font-medium whitespace-nowrap">{counts.decisions(waiting)}</p>
          <Button loading={send.isPending} onClick={() => send.mutate({ message: "" })}>
            <SendIcon aria-hidden="true" />
            {agent ? t("send.to", { agent }) : t("send.prepare")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function LastDelivery({
  delivery: { status, createdAt, copyText },
  agent,
}: {
  delivery: Delivery;
  agent: string | undefined;
}) {
  const { t } = useLanguage();
  const dates = useDates();
  const name = agent ?? t("send.agent");
  const arrived = status === "delivered" || status === "queued";
  return (
    <div className="flex items-center gap-2" role="status">
      {arrived ? (
        <CheckIcon aria-hidden="true" className="size-4 shrink-0 text-celadon-ink" />
      ) : (
        <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0 text-amber-ink" />
      )}
      <p className="flex-1">
        {t(`delivery.${status}`, { agent: name })}{" "}
        <span className="text-xs text-muted-foreground">{dates.moment(createdAt)}</span>
      </p>
      <CopyButton text={copyText} copy={t("send.copy")} copied={t("send.copied")} />
    </div>
  );
}
