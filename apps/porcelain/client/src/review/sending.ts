import { type Claim, type Topic, waitsToBeSent } from "@porcelain/contracts";
import { useSend } from "../changes.ts";
import { useDeliveries } from "../queries.ts";
import { agentName, countWords } from "./words.ts";

export function useSending(
  { id, agentTarget }: Topic,
  claims: readonly Claim[],
  language: Parameters<typeof countWords>[0],
) {
  const send = useSend(id);
  const { data: deliveries } = useDeliveries(id);
  const releases = new Set(claims.map(({ decision }) => decision?.releasedAt));
  const last = deliveries?.find(({ createdAt }) => releases.has(createdAt));
  const waiting = claims.filter(waitsToBeSent).length;
  if (waiting === 0 && !last) return null;
  const { t } = language;
  const counts = countWords(language);
  const agent = agentName(agentTarget);
  return {
    send: () => send.mutate({ message: "" }),
    sendWords: agent ? t("send.to", { agent }) : t("send.prepare"),
    sending: send.isPending,
    error: send.error,
    delivery: last && {
      ...last,
      arrived: last.status === "delivered" || last.status === "queued",
      words: t(`delivery.${last.status}`, { agent: agent ?? t("send.agent") }),
    },
    waiting: waiting > 0 ? counts.decisions(waiting) : null,
  };
}

export type Sent = NonNullable<NonNullable<ReturnType<typeof useSending>>["delivery"]>;
