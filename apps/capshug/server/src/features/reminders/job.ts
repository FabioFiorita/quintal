import { isRunningLow } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { confirmedLapsed, type SubscriptionsContext } from "@quintal/subscriptions/server";
import type { PushMessage } from "../../integrations/push/messages.ts";
import type { DoseStore } from "../doses/domain.ts";
import { dosesSince, medicineOf, type MedicineStore } from "../medicines/domain.ts";
import type { PersonForDailyNotice, ReminderStore } from "./domain.ts";
import { courseEndNotice, doseNotice, lowStockNotice, stoppedNotice } from "./messages.ts";
import { sendPushes, type PushContext } from "./push.ts";
import {
  blankReminderValues,
  deliveryId,
  endsTomorrow,
  followUpAt,
  inDailyNoticeHour,
  nextDailyNoticeAt,
  nextDoseTooClose,
  noticeGroups,
  noticeMove,
  type Delivery,
  type DueNotice,
  type NoticeGroup,
  type ReminderDevice,
  type Translate,
} from "./notices.pure.ts";
import { localDateOf } from "../medicines/occurrences.pure.ts";

export const noticesPerRun = 500;
export const dailyNoticePeoplePerRun = 20;
export const keepDeliveriesDays = 7;

export interface ReminderJobContext extends PushContext {
  reminders: ReminderStore;
  doses: Pick<DoseStore, "dosesDue">;
  medicines: Pick<MedicineStore, "medicines">;
  subscriptions: SubscriptionsContext;
}

interface Outgoing extends Delivery {
  message: PushMessage;
}

function translate(device: ReminderDevice): Translate {
  return (key, values = {}) =>
    translator(device.language)(key, { ...blankReminderValues, ...values });
}

async function claimAndSend(context: ReminderJobContext, outgoing: Outgoing[], now: string) {
  if (outgoing.length === 0) return;
  const claimed = await context.reminders.claim(
    outgoing.map(({ deviceId, accountId, kind, key }) => ({ deviceId, accountId, kind, key })),
    now,
  );
  await sendPushes(
    context,
    outgoing.filter((delivery) => claimed.has(deliveryId(delivery))),
    now,
  );
}

function stopped(accountId: string, devices: ReminderDevice[]): Outgoing[] {
  return devices.map((device) => ({
    deviceId: device.id,
    accountId,
    kind: "reminders_stopped",
    key: "reminders_stopped",
    message: stoppedNotice(translate(device), device),
  }));
}

async function remindersOn(
  context: ReminderJobContext,
  accountId: string,
  devices: ReminderDevice[],
) {
  if (await confirmedLapsed(context.subscriptions, accountId)) {
    return { on: false, outgoing: stopped(accountId, devices) };
  }
  await context.reminders.forgetStopped(accountId);
  return { on: true, outgoing: [] };
}

async function groupNotices(
  context: ReminderJobContext,
  group: NoticeGroup,
  covered: Set<string>,
): Promise<DueNotice[]> {
  if (group.kind === "follow_up") {
    const upcoming = await context.doses.dosesDue(
      group.accountId,
      followUpAt(group.dueAt),
      followUpAt(followUpAt(group.dueAt)),
    );
    const others = upcoming.filter(({ source }) => source === "schedule").map(({ dueAt }) => dueAt);
    return nextDoseTooClose(group, others) ? [] : group.notices;
  }
  if (group.kind === "snoozed") return group.notices;
  return group.notices.filter((notice) => notice.alert !== "alarm" || !covered.has(notice.doseId));
}

async function accountNotices(
  context: ReminderJobContext,
  groups: NoticeGroup[],
  devices: ReminderDevice[],
  covered: Set<string>,
): Promise<Outgoing[]> {
  const [first] = groups;
  if (!first || devices.length === 0) return [];
  const { on, outgoing } = await remindersOn(context, first.accountId, devices);
  if (!on) return outgoing;
  const messages: Outgoing[] = [];
  for (const group of groups) {
    const notices = await groupNotices(context, group, covered);
    if (notices.length === 0) continue;
    for (const device of devices) {
      messages.push({
        deviceId: device.id,
        accountId: group.accountId,
        kind: group.kind === "follow_up" ? "doses_follow_up" : "doses_due",
        key: group.key,
        message: doseNotice(translate(device), group, notices, device),
      });
    }
  }
  return messages;
}

export async function sendDoseNotices(context: ReminderJobContext, now: string) {
  const notices = await context.reminders.dueNotices(now, noticesPerRun);
  if (notices.length === 0) return;
  const groups = noticeGroups(notices, now);
  const byAccount = Map.groupBy(groups, ({ accountId }) => accountId);
  const devices = Map.groupBy(
    await context.reminders.activeDevices([...byAccount.keys()]),
    ({ accountId }) => accountId,
  );
  const alarmDoses = groups
    .filter(({ kind }) => kind === "due")
    .flatMap(({ notices: due }) => due.filter(({ alert }) => alert === "alarm"))
    .map(({ doseId }) => doseId);
  const covered = await context.reminders.coveredDoses(alarmDoses);
  const outgoing: Outgoing[] = [];
  const retry = new Set<string>();
  for (const [accountId, accountGroups] of byAccount) {
    try {
      outgoing.push(
        ...(await accountNotices(context, accountGroups, devices.get(accountId) ?? [], covered)),
      );
    } catch (error) {
      retry.add(accountId);
      console.error(
        "Couldn't prepare an account's reminders; trying again next minute",
        accountId,
        error,
      );
    }
  }
  await claimAndSend(context, outgoing, now);
  await context.reminders.moveNotices(
    notices
      .filter(({ accountId }) => !retry.has(accountId))
      .map((notice) => noticeMove(notice, now)),
  );
}

async function dailyNotices(
  context: ReminderJobContext,
  person: Pick<PersonForDailyNotice, "accountId" | "timeZone" | "lowStockAlerts">,
  now: string,
): Promise<Outgoing[]> {
  const states = await context.medicines.medicines(person.accountId, dosesSince(now));
  const medicines = states
    .map((state) => medicineOf(state, now))
    .filter(({ status }) => status !== "archived");
  const low = person.lowStockAlerts ? medicines.filter(isRunningLow) : [];
  const ending = medicines.filter(
    ({ courseEndsAt, finished, status }) =>
      courseEndsAt !== null &&
      !finished &&
      status === "active" &&
      endsTomorrow(courseEndsAt, person.timeZone, now),
  );
  if (low.length === 0 && ending.length === 0) return [];
  const devices = await context.reminders.activeDevices([person.accountId]);
  if (devices.length === 0) return [];
  if (await confirmedLapsed(context.subscriptions, person.accountId)) return [];
  const today = localDateOf(now, person.timeZone);
  return devices.flatMap((device): Outgoing[] => {
    const t = translate(device);
    const base = { deviceId: device.id, accountId: person.accountId };
    return [
      ...(low.length > 0
        ? [
            {
              ...base,
              kind: "low_stock" as const,
              key: `low_stock:${today}`,
              message: lowStockNotice(t, low, device),
            },
          ]
        : []),
      ...ending.map((medicine) => ({
        ...base,
        kind: "course_end" as const,
        key: `course_end:${medicine.id}:${medicine.courseEndsAt ?? ""}`,
        message: courseEndNotice(t, medicine, device),
      })),
    ];
  });
}

export async function sendDailyNotices(context: ReminderJobContext, now: string) {
  const people = await context.reminders.peopleForDailyNotices(now, dailyNoticePeoplePerRun);
  if (people.length === 0) return;
  await context.reminders.setNextDailyNotices(
    people.map(({ personId, timeZone }) => ({ personId, at: nextDailyNoticeAt(timeZone, now) })),
  );
  const outgoing: Outgoing[] = [];
  for (const person of people) {
    if (!person.hasDevices || !inDailyNoticeHour(person.timeZone, now)) continue;
    try {
      outgoing.push(...(await dailyNotices(context, person, now)));
    } catch (error) {
      console.error("Couldn't prepare an account's daily reminders", person.accountId, error);
    }
  }
  await claimAndSend(context, outgoing, now);
}

export async function runReminderJob(context: ReminderJobContext, now: string) {
  await sendDoseNotices(context, now);
  await sendDailyNotices(context, now);
  await context.reminders.forgetDeliveriesBefore(
    new Date(Date.parse(now) - keepDeliveriesDays * 86_400_000).toISOString(),
  );
}
