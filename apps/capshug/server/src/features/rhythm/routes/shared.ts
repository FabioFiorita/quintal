import {
  chapterSentences,
  chapterWritingRequest,
  type ChapterFact,
  type ChapterMilestone,
  type DoseChanges,
} from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { AiError } from "@quintal/ai/server";
import { localeFrom, type Locale } from "@quintal/i18n/locales";
import type { Context } from "hono";
import { requestTask } from "@quintal/api/server";
import { rhythmContext } from "../../../http/contexts.ts";
import type { PushMessage } from "../../../integrations/push/messages.ts";
import type { DosesContext } from "../../medicines/doses/domain.ts";
import { medicineLimitFor } from "../../../http/plans.pure.ts";
import { planContext, type CapshugEnv } from "../../../http/routes.ts";
import type { ReminderDevice } from "../../reminders/notices.pure.ts";
import { sendPushes } from "../../reminders/push.ts";
import { unlockChapters } from "../domain.ts";

export function chapterLanguage(context: Context<CapshugEnv>) {
  return localeFrom(context.req.header("accept-language"));
}

export function sentencesWriter(accountId: string, context: Context<CapshugEnv>, language: Locale) {
  return async (facts: ChapterFact[]) => {
    await medicineLimitFor(planContext(context.env, accountId), "generate");
    const written = await context.env.ai.model.generate(chapterWritingRequest(facts, language));
    const fitting = chapterSentences(facts, written.sentences);
    if (fitting === null) throw new AiError("ai_failed");
    return fitting;
  };
}

function chapterNotice(milestone: ChapterMilestone, device: ReminderDevice): PushMessage {
  const t = translator(device.language);
  const doses = new Intl.NumberFormat(device.language).format(milestone);
  return {
    kind: "alert",
    token: device.pushToken,
    title:
      milestone === 50
        ? t("rhythm.firstChapterReady", { doses })
        : t("rhythm.chapterReady", { doses }),
    body: null,
    level: "active",
    category: null,
    data: { kind: "rhythm_chapter", milestone },
  };
}

export async function openChapters(
  context: Context<CapshugEnv>,
  doses: DosesContext,
  changes: DoseChanges,
) {
  const unlocked = await unlockChapters(rhythmContext(context, doses), changes);
  const newest = unlocked.at(-1);
  if (newest === undefined) return;
  try {
    const preferences = await context.env.reminders.preferences(doses.accountId);
    if (preferences?.progressNotifications === false) return;
    const devices = await context.env.reminders.activeDevices([doses.accountId]);
    await sendPushes(
      context.env,
      devices.map((device) => ({ deviceId: device.id, message: chapterNotice(newest, device) })),
      context.env.now(),
      { where: "request", task: requestTask(context) },
    );
  } catch (error) {
    console.error("Couldn't announce the new rhythm chapter", doses.accountId, error);
  }
}
