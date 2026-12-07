import { doseCategories, doseVerb, type PushData } from "@capshug/contracts";
import type { PushMessage } from "../../integrations/push/messages.ts";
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

export function doseNotice(
  t: Translate,
  group: NoticeGroup,
  notices: readonly DueNotice[],
  device: ReminderDevice,
  stopsOn: string | null,
): PushMessage {
  const medicines = names(notices);
  const [only] = medicines;
  const one = medicines.length === 1 && only !== undefined;
  const followUp = group.kind === "follow_up";
  const verb = doseVerb(...notices.map(({ form }) => form));
  const title = one
    ? t(followUp ? "reminders.followUpOne" : "reminders.dueOne", { name: only, context: verb })
    : t(followUp ? "reminders.followUpMany" : "reminders.dueMany", { context: verb });
  const data: PushData = {
    kind: followUp ? "doses_follow_up" : "doses_due",
    dueAt: group.dueAt,
    doses: notices.map(({ doseId, version }) => ({ id: doseId, version })),
  };
  return {
    kind: "alert",
    token: device.pushToken,
    title,
    body:
      [
        one ? null : listed(t, medicines),
        stopsOn === null ? null : t("reminders.stopsOn", { date: dayAndMonth(stopsOn, device) }),
      ]
        .filter((line) => line !== null)
        .join("\n") || null,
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
