import type { PushData } from "@porcelain/contracts";
import { translator } from "@porcelain/i18n";
import { reportPushProblems, type PushSender } from "@quintal/integrations/server/push";
import type { ServerErrorContext, ServerErrorReporting } from "@quintal/integrations/server";
import type { PhoneService } from "../features/notifications/store.ts";

export interface TellContext {
  phones: PhoneService;
  push: PushSender;
  reporting: ServerErrorReporting;
  now: () => string;
}

const words = {
  ready: "push.ready",
  asked: "push.asked",
  answered: "push.answered",
} as const;

export async function tellPhones(
  { phones, push, reporting, now }: TellContext,
  accountId: string,
  review: string,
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
        body: review,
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
