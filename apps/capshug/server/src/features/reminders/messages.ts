import { doseCategories, doseVerb, takeWindow, type PushData } from "@capshug/contracts";
import type { PushMessage } from "../../integrations/push/messages.ts";
import { amountWords } from "../medicines/amount.pure.ts";
import {
  interruptionLevel,
  type DueNotice,
  type NoticeGroup,
  type ReminderDevice,
  type Translate,
} from "./notices.pure.ts";

function names(notices: readonly { name: string }[]) {
  return [...new Set(notices.map(({ name }) => name))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
}

function dayAndMonth(date: string, device: ReminderDevice) {
  return new Intl.DateTimeFormat(device.language, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(Date.parse(date));
}

export function listed(t: Translate, items: readonly string[]) {
  if (items.length < 2) return items.join("");
  return t("reminders.list", { rest: items.slice(0, -1).join(", "), last: items.at(-1) ?? "" });
}

function doseTime(dueAt: string, timeZone: string, device: ReminderDevice) {
  return new Intl.DateTimeFormat(device.language, {
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  }).format(Date.parse(dueAt));
}

function oneEach(notices: readonly DueNotice[]) {
  const byMedicine = new Map<string, DueNotice>();
  for (const notice of notices) {
    if (!byMedicine.has(notice.medicineId)) byMedicine.set(notice.medicineId, notice);
  }
  return [...byMedicine.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

export function doseNotice(
  t: Translate,
  group: NoticeGroup,
  notices: readonly DueNotice[],
  device: ReminderDevice,
  stopsOn: string | null,
): PushMessage {
  const medicines = oneEach(notices);
  const [only] = medicines;
  const one = medicines.length === 1 && only !== undefined;
  const followUp = group.kind === "follow_up";
  const verb = doseVerb(...notices.map(({ form }) => form));
  const amountOf = (notice: DueNotice) => amountWords(t, device.language, notice.amount, notice);
  const title = one
    ? t(followUp ? "reminders.followUpOne" : "reminders.dueOne", { name: only.name, context: verb })
    : t(followUp ? "reminders.followUpMany" : "reminders.dueMany", { context: verb });
  const what = one
    ? [
        followUp
          ? t("reminders.wasDue", {
              amount: amountOf(only),
              time: doseTime(group.dueAt, only.timeZone, device),
              context: verb,
            })
          : t("reminders.doseOne", { amount: amountOf(only), name: only.name, context: verb }),
      ]
    : medicines.map((notice) =>
        t("reminders.amountOf", { amount: amountOf(notice), name: notice.name }),
      );
  const reviewAt = Math.min(
    ...notices.map(
      (notice) =>
        takeWindow(notice, notice.nextDoseAt, notice.scheduleKind ?? undefined).until ?? Infinity,
    ),
  );
  const data: PushData = {
    ...(Number.isFinite(reviewAt) ? { reviewAt: new Date(reviewAt).toISOString() } : {}),
    kind: followUp ? "doses_follow_up" : "doses_due",
    dueAt: group.dueAt,
    doses: notices.map(({ doseId, version }) => ({ id: doseId, version })),
  };
  return {
    kind: "alert",
    token: device.pushToken,
    title,
    body: [
      ...what,
      ...(stopsOn === null ? [] : [t("reminders.stopsOn", { date: dayAndMonth(stopsOn, device) })]),
    ].join("\n"),
    level: interruptionLevel(
      notices.map(({ alert }) => alert),
      device,
    ),
    category:
      stopsOn === null ? doseCategories[device.reminderVerbs.includes(verb) ? verb : "take"] : null,
    data,
  };
}

export function lowStockNotice(
  t: Translate,
  medicines: readonly { id: string; name: string }[],
  device: ReminderDevice,
): PushMessage {
  const all = names(medicines);
  const [only] = all;
  const one = all.length === 1 && only !== undefined;
  return {
    kind: "alert",
    token: device.pushToken,
    title: one ? t("reminders.lowStockOne", { name: only }) : t("reminders.lowStockMany"),
    body: one ? null : listed(t, all),
    level: "time-sensitive",
    category: null,
    data: { kind: "low_stock", medicineIds: medicines.map(({ id }) => id) },
  };
}

export function courseEndNotice(
  t: Translate,
  medicine: { id: string; name: string },
  device: ReminderDevice,
): PushMessage {
  return {
    kind: "alert",
    token: device.pushToken,
    title: t("reminders.courseEnd", { name: medicine.name }),
    body: t("reminders.courseEndBody"),
    level: "time-sensitive",
    category: null,
    data: { kind: "course_end", medicineId: medicine.id },
  };
}
