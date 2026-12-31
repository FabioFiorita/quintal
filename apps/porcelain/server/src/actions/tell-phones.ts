import { waitsForReview } from "@porcelain/contracts/rules";
import type { ListedTopic, PushData } from "@porcelain/contracts";
import { translator } from "@porcelain/i18n";
import { reportPushProblems, type PushSender } from "@quintal/integrations/push";
import type { ServerErrorContext, ServerErrorReporting } from "@quintal/integrations/server";
import type { PhoneService } from "../features/notifications/store.ts";

export interface TellContext {
  phones: PhoneService;
  push: PushSender;
  reporting: ServerErrorReporting;
  now: () => string;
}

const waitsOn = {
  ready: waitsForReview,
  asked: ({ news }: ListedTopic) => news.asked.length > 0,
  answered: ({ news }: ListedTopic) => news.answered.length > 0,
};

const words = {
  ready: "push.ready",
  asked: "push.asked",
  answered: "push.answered",
} as const;

export function newlyWaits(before: ListedTopic | undefined, now: ListedTopic) {
  if (now.archivedAt !== null) return undefined;
  const kinds = ["ready", "asked", "answered"] as const;
  return kinds.find((kind) => waitsOn[kind](now) && !(before && waitsOn[kind](before)));
}

export async function tellPhones(
  { phones, push, reporting, now }: TellContext,
  accountId: string,
  data: PushData,
  place: ServerErrorContext,
) {
  try {
    const told = await phones.of(accountId, now());
    if (told.length === 0) return;
    const outcomes = await push.send(
      told.map(({ pushToken, language }) => ({
        kind: "alert",
        token: pushToken,
        title: translator(language)(words[data.kind]),
        body: null,
        level: "active",
        category: null,
        data,
      })),
    );
    await phones.forget(
      told.flatMap(({ pushToken }, index) =>
        outcomes[index]?.status === "rejected" ? [pushToken] : [],
      ),
    );
    reportPushProblems(
      reporting,
      outcomes.flatMap((outcome) => (outcome.status === "failed" ? [outcome.problem] : [])),
      place,
    );
  } catch (error) {
    reporting.report(error, place);
  }
}
