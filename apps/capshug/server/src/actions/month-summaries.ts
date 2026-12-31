import { limits, type PushData } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { monthName } from "@capshug/i18n/dates";
import { reportJobError } from "@quintal/integrations/server";
import { confirmedLapsed, type SubscriptionsContext } from "@quintal/subscriptions/server";
import type { PushMessage } from "@quintal/integrations/server/push";
import type { AchievementStore } from "../features/achievements/domain.ts";
import { createDosesContext, type DoseStore } from "../features/medicines/doses/domain.ts";
import type { MedicineStore } from "../features/medicines/domain.ts";
import type { PersonForMonthSummary, ReminderStore } from "../features/reminders/domain.ts";
import { claimAndSend, type DeliveryContext, type Outgoing } from "../features/reminders/job.ts";
import type { ReminderDevice } from "../features/reminders/notices.pure.ts";
import { summarizeMonth, type RhythmStore } from "../features/rhythm/domain.ts";
import { monthToSummarize, nextMonthSummaryAt } from "../features/rhythm/months.pure.ts";

const monthSummaryPeoplePerRun = 20;
export const monthJobName = "month-summaries";

export interface MonthJobContext extends DeliveryContext {
  reminders: DeliveryContext["reminders"] &
    Pick<ReminderStore, "peopleForMonthSummaries" | "setNextMonthSummaries" | "activeDevices">;
  medicines: MedicineStore;
  doses: DoseStore;
  rhythm: Pick<RhythmStore, "keepMonth">;
  achievements: Pick<AchievementStore, "earned">;
  subscriptions: SubscriptionsContext;
}

function monthNotice(month: string, device: ReminderDevice): PushMessage<PushData> {
  return {
    kind: "alert",
    token: device.pushToken,
    title: translator(device.language)("rhythm.monthReady", {
      month: monthName(device.language, month),
    }),
    body: null,
    level: "active",
    category: null,
    data: { kind: "rhythm_month", month },
  };
}

async function personSummary(
  context: MonthJobContext,
  person: PersonForMonthSummary,
  month: string,
  now: string,
): Promise<Outgoing[]> {
  const doses = createDosesContext({
    store: context.medicines,
    doses: context.doses,
    limits,
    accountId: person.accountId,
    now: () => now,
    newId: () => crypto.randomUUID(),
  });
  const summary = await summarizeMonth(
    doses,
    month,
    { id: person.personId, timeZone: person.timeZone },
    await context.achievements.earned(person.accountId),
  );
  if (summary === null) return [];
  if (await confirmedLapsed(context.subscriptions, person.accountId)) return [];
  const devices = await context.reminders.activeDevices([person.accountId]);
  if (devices.length === 0) return [];
  await context.rhythm.keepMonth(person.accountId, summary, now);
  return devices.map((device) => ({
    deviceId: device.id,
    accountId: person.accountId,
    kind: "rhythm_month",
    key: `rhythm_month:${month}`,
    message: monthNotice(month, device),
  }));
}

export async function sendMonthSummaries(context: MonthJobContext, now: string) {
  const people = await context.reminders.peopleForMonthSummaries(now, monthSummaryPeoplePerRun);
  if (people.length === 0) return;
  await context.reminders.setNextMonthSummaries(
    people.map(({ personId, timeZone }) => ({ personId, at: nextMonthSummaryAt(timeZone, now) })),
  );
  const outgoing: Outgoing[] = [];
  for (const person of people) {
    const month = monthToSummarize(person.timeZone, now);
    if (month === null || !person.hasDevices || !person.progressNotifications) continue;
    try {
      outgoing.push(...(await personSummary(context, person, month, now)));
    } catch (error) {
      reportJobError(context.reporting, monthJobName, error);
    }
  }
  await claimAndSend(context, outgoing, now);
}
