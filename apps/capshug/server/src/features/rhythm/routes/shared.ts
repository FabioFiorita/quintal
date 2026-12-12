import {
  chapterSentences,
  chapterWritingRequest,
  type Badge,
  type ChapterFact,
} from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { AiError } from "@quintal/ai/server";
import { localeFrom } from "@quintal/auth/server";
import type { Context } from "hono";
import type { PushMessage } from "../../../integrations/push/messages.ts";
import type { DosesContext } from "../../doses/domain.ts";
import type { MedicinesEnv } from "../../medicines/routes/shared.ts";
import type { ReminderDevice } from "../../reminders/notices.pure.ts";
import { sendPushes } from "../../reminders/push.ts";
import type { Milestone } from "../chapters.pure.ts";
import { unlockChapters, type RhythmContext } from "../domain.ts";
import type { DoseChanges } from "../../doses/domain.ts";

export function rhythmContext(
  context: Context<MedicinesEnv>,
  doses: DosesContext,
): RhythmContext<Badge> {
  return { ...doses, rhythm: context.env.rhythm };
}

export function chapterLanguage(context: Context<MedicinesEnv>) {
  return localeFrom(context.req.header("accept-language"));
}

export function sentencesWriter(
  context: Context<MedicinesEnv>,
  fromPhone: string[] | null,
  language: ReturnType<typeof chapterLanguage>,
) {
  return async (facts: ChapterFact[]) => {
    const kept = fromPhone === null ? null : chapterSentences(facts, fromPhone);
    if (kept !== null) return kept;
    const written = await context.env.ai.model.generate(chapterWritingRequest(facts, language));
    const fitting = chapterSentences(facts, written.sentences);
    if (fitting === null) throw new AiError("ai_failed");
    return fitting;
  };
}

export function chapterNotice(milestone: Milestone, device: ReminderDevice): PushMessage {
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
  context: Context<MedicinesEnv>,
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
      { where: "request", task: `${context.req.method} ${context.req.routePath}` },
    );
  } catch (error) {
    console.error("Couldn't announce the new rhythm chapter", doses.accountId, error);
  }
}
