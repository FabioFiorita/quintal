import type { Delivery, Topic } from "@porcelain/contracts";
import type { Translate } from "@porcelain/i18n";
import { inNoLine } from "@quintal/api/client";
import { keys } from "../../keys.ts";
import { change } from "../../product.ts";
import { refresh } from "../../refresh.ts";
import { agentCalled, agentName } from "../../words.ts";
import { useDeliveries } from "../agents/send.ts";
import { workKey } from "../work-done.ts";

const useAskAgain = change((client, topicId: string) => ({
  ...inNoLine,
  mutationKey: workKey("review_asked", topicId),
  mutationFn: () => client.askAgain(topicId),
  onSettled: refresh([...keys.topic(topicId), "deliveries"]),
}));

interface Asked {
  readonly words: string;
  readonly action?: string;
  readonly leads?: boolean;
  readonly copyText?: string;
}

function askedWords(
  t: Translate,
  topic: Topic,
  last: Delivery | undefined,
  isWritten: boolean,
): Asked {
  const agent = agentCalled(t, topic);
  if (!last) {
    const isKnown = agentName(topic.agentTarget) !== undefined;
    return {
      words: t(isWritten ? "ask.stale" : "ask.none"),
      action: t(isKnown ? "ask.agent" : "ask.message", { agent }),
      leads: true,
    };
  }
  const { status, problem, copyText } = last;
  if (status === "copy_only") return { words: t("ask.paste"), copyText };
  if (status === "failed") {
    const why = problem === "needs_approval" ? "comment.needsApproval" : "ask.failed";
    return { words: t(why, { agent }), copyText, action: t("app.retry") };
  }
  const has = status === "queued" ? "ask.queued" : isWritten ? "ask.updating" : "ask.writing";
  return { words: t(has, { agent }), action: t("ask.again") };
}

export function useAsking(t: Translate, topic: Topic, isWritten: boolean) {
  const { mutate, isPending, error } = useAskAgain(topic.id);
  const { data: deliveries } = useDeliveries(topic.id);
  if (!deliveries) return undefined;
  const last = deliveries.find(({ asksAt }) =>
    isWritten ? asksAt === topic.headSha : asksAt !== undefined,
  );
  const asked = askedWords(t, topic, last, isWritten);
  return {
    ...asked,
    ...(isPending ? { words: t("comment.sending", { agent: agentCalled(t, topic) }) } : {}),
    ask: () => mutate(),
    working: isPending,
    error,
  };
}
