import type {
  ChapterMilestone,
  DoseChanges,
  EditDose,
  PushData,
  TakeAsNeeded,
  TakeDoses,
} from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import type { ServerErrorContext } from "@quintal/integrations/server";
import { awardAchievements, type AchievementsContext } from "../features/achievements/domain.ts";
import { editDose, takeAsNeeded, takeDoses } from "../features/medicines/doses/domain.ts";
import type { ReminderStore } from "../features/reminders/domain.ts";
import type { ReminderDevice } from "../features/reminders/notices.pure.ts";
import { sendPushes, type PushContext } from "../features/reminders/push.ts";
import { unlockChapters, type RhythmContext } from "../features/rhythm/domain.ts";
import type { PushMessage } from "@quintal/integrations/server/push";

export interface RecordDosesContext extends AchievementsContext, RhythmContext {
  announce: PushContext & {
    reminders: Pick<ReminderStore, "preferences">;
    place: ServerErrorContext;
  };
}

function chapterNotice(milestone: ChapterMilestone, device: ReminderDevice): PushMessage<PushData> {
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

async function announceChapter(context: RecordDosesContext, milestone: ChapterMilestone) {
  const { accountId, announce } = context;
  try {
    const preferences = await announce.reminders.preferences(accountId);
    if (preferences?.progressNotifications === false) return;
    const devices = await announce.reminders.activeDevices([accountId]);
    await sendPushes(
      announce,
      devices.map((device) => ({
        deviceId: device.id,
        message: chapterNotice(milestone, device),
      })),
      context.now(),
      announce.place,
    );
  } catch (error) {
    console.error("Couldn't announce the new rhythm chapter", accountId, error);
  }
}

async function recorded(context: RecordDosesContext, changes: DoseChanges) {
  await awardAchievements(context, changes);
  const newest = (await unlockChapters(context, changes)).at(-1);
  if (newest !== undefined) await announceChapter(context, newest);
  return changes;
}

export async function recordTakenDoses(context: RecordDosesContext, { doses, takenAt }: TakeDoses) {
  return recorded(context, await takeDoses(context, doses, takenAt));
}

export async function recordDoseEdit(context: RecordDosesContext, doseId: string, edit: EditDose) {
  return recorded(context, await editDose(context, doseId, edit));
}

export async function recordAsNeededDose(
  context: RecordDosesContext,
  medicineId: string,
  input: TakeAsNeeded,
) {
  return recorded(context, await takeAsNeeded(context, medicineId, input));
}
