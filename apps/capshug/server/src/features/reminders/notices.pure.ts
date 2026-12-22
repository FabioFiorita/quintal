import type { AmountWording } from "../medicines/amount.pure.ts";
import type {
  AlertKind,
  DoseUnit,
  DoseVerb,
  MedicineForm,
  ScheduleInput,
} from "../medicines/domain.ts";
import { addDays, localDateOf, localDueOf, wallTimeOn } from "../medicines/occurrences.pure.ts";

const followUpAfterMinutes = 30;
const staleAfterMinutes = 10;
const dailyNoticeTime = "10:00";

const minute = 60_000;

export interface DueNotice {
  doseId: string;
  version: number;
  accountId: string;
  personId: string;
  person: string | null;
  medicineId: string;
  name: string;
  form: MedicineForm;
  unit: DoseUnit;
  amount: number;
  timeZone: string;
  alert: AlertKind;
  dueAt: string;
  missedAt: string | null;
  scheduleKind: ScheduleInput["kind"] | null;
  nextDoseAt: string | null;
  nextNotifyAt: string;
  snoozedUntil: string | null;
  takeable: boolean;
}

export type NoticeKind = "due" | "snoozed" | "follow_up";

export interface NoticeGroup {
  accountId: string;
  personId: string;
  person: string | null;
  kind: NoticeKind;
  key: string;
  dueAt: string;
  notices: DueNotice[];
}

export interface NoticeMove {
  doseId: string;
  from: string;
  to: string | null;
}

export interface ReminderDevice {
  id: string;
  accountId: string;
  pushToken: string;
  platform: "ios" | "android";
  language: "en" | "pt-BR";
  criticalAlertsEnabled: boolean;
  reminderVerbs: DoseVerb[];
  disabledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderValues {
  person: string;
  name: string;
  rest: string;
  last: string;
  date: string;
  amount: string;
  time: string;
}

export const blankReminderValues: ReminderValues = {
  person: "",
  name: "",
  rest: "",
  last: "",
  date: "",
  amount: "",
  time: "",
};

export type Translate = (
  key:
    | "reminders.list"
    | "reminders.stopsOn"
    | "reminders.dueOne"
    | "reminders.dueMany"
    | "reminders.followUpOne"
    | "reminders.followUpMany"
    | "reminders.dueForOne"
    | "reminders.dueForMany"
    | "reminders.followUpForOne"
    | "reminders.followUpForMany"
    | "reminders.doseOne"
    | "reminders.wasDue"
    | "reminders.amountOf"
    | "reminders.lowStockOne"
    | "reminders.lowStockMany"
    | "reminders.lowStockForOne"
    | "reminders.lowStockForMany"
    | "reminders.courseEnd"
    | "reminders.courseEndFor"
    | "reminders.courseEndBody"
    | AmountWording,
  values?: Partial<ReminderValues> & { context?: DoseVerb },
) => string;

function later(instant: string, minutes: number) {
  return new Date(Date.parse(instant) + minutes * minute).toISOString();
}

function noticeKind(notice: DueNotice): NoticeKind {
  if (notice.snoozedUntil !== null && notice.nextNotifyAt === notice.snoozedUntil) return "snoozed";
  return notice.nextNotifyAt === notice.dueAt ? "due" : "follow_up";
}

export function followUpAt(dueAt: string) {
  return later(dueAt, followUpAfterMinutes);
}

function isStale(notice: DueNotice, now: string) {
  return Date.parse(now) - Date.parse(notice.nextNotifyAt) > staleAfterMinutes * minute;
}

export function noticeMove(notice: DueNotice, now: string): NoticeMove {
  const followUp = followUpAt(notice.dueAt);
  const followsUp = notice.takeable && noticeKind(notice) === "due" && followUp > now;
  return { doseId: notice.doseId, from: notice.nextNotifyAt, to: followsUp ? followUp : null };
}

export function personKey(
  key: string,
  { personId, person }: { personId: string; person: string | null },
) {
  return person === null ? key : `${key}:${personId}`;
}

function groupKey(notice: DueNotice, kind: NoticeKind) {
  if (kind === "snoozed") return personKey(`snooze:${notice.nextNotifyAt}`, notice);
  return personKey(`${kind === "due" ? "due" : "follow_up"}:${notice.dueAt}`, notice);
}

export function noticeGroups(notices: readonly DueNotice[], now: string): NoticeGroup[] {
  const groups = new Map<string, NoticeGroup>();
  for (const notice of notices) {
    if (!notice.takeable || isStale(notice, now)) continue;
    const kind = noticeKind(notice);
    const key = groupKey(notice, kind);
    const id = `${notice.accountId} ${key}`;
    const group = groups.get(id) ?? {
      accountId: notice.accountId,
      personId: notice.personId,
      person: notice.person,
      kind,
      key,
      dueAt: notice.dueAt,
      notices: [],
    };
    group.notices.push(notice);
    if (notice.dueAt < group.dueAt) group.dueAt = notice.dueAt;
    groups.set(id, group);
  }
  return [...groups.values()];
}

export function nextDoseTooClose(group: NoticeGroup, upcomingDueAts: readonly string[]) {
  const from = followUpAt(group.dueAt);
  const until = later(from, followUpAfterMinutes);
  return upcomingDueAts.some((dueAt) => dueAt >= from && dueAt < until);
}

export function nextNotifyAfterUndo(dueAt: string, now: string) {
  if (dueAt > now) return dueAt;
  const followUp = followUpAt(dueAt);
  return followUp > now ? followUp : null;
}

export function interruptionLevel(
  alerts: readonly AlertKind[],
  device: Pick<ReminderDevice, "criticalAlertsEnabled">,
): "time-sensitive" | "critical" {
  return alerts.includes("critical") && device.criticalAlertsEnabled
    ? "critical"
    : "time-sensitive";
}

export function nextDailyNoticeAt(timeZone: string, now: string) {
  const today = localDateOf(now, timeZone);
  const todayAt = wallTimeOn(today, dailyNoticeTime, timeZone);
  return todayAt > now ? todayAt : wallTimeOn(addDays(today, 1), dailyNoticeTime, timeZone);
}

export function inDailyNoticeHour(timeZone: string, now: string) {
  return localDueOf(now, timeZone).slice(11, 13) === dailyNoticeTime.slice(0, 2);
}

export function endsTomorrow(courseEndsAt: string, timeZone: string, now: string) {
  const lastDay = localDateOf(new Date(Date.parse(courseEndsAt) - 1).toISOString(), timeZone);
  return lastDay === addDays(localDateOf(now, timeZone), 1);
}

export type DeliveryKind =
  | "doses_due"
  | "doses_follow_up"
  | "low_stock"
  | "course_end"
  | "rhythm_month";

export interface Delivery {
  deviceId: string;
  accountId: string;
  kind: DeliveryKind;
  key: string;
}

export function deliveryId({ deviceId, key }: Pick<Delivery, "deviceId" | "key">) {
  return `${deviceId} ${key}`;
}
