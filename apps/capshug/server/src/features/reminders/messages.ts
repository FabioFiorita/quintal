import {
  doseCategories,
  doseVerb,
  takeWindow,
  type DoseVerb,
  type PushData,
} from "@capshug/contracts";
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

function listed(t: Translate, items: readonly string[]) {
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

function doseTitle(
  t: Translate,
  { kind, person }: NoticeGroup,
  name: string | null,
  context: DoseVerb,
) {
  const followUp = kind === "follow_up";
  if (person === null) {
    return name === null
      ? t(followUp ? "reminders.followUpMany" : "reminders.dueMany", { context })
      : t(followUp ? "reminders.followUpOne" : "reminders.dueOne", { name, context });
  }
  return name === null
    ? t(followUp ? "reminders.followUpForMany" : "reminders.dueForMany", { person, context })
    : t(followUp ? "reminders.followUpForOne" : "reminders.dueForOne", { person, name, context });
}

export function doseNotice(
  t: Translate,
  group: NoticeGroup,
  notices: readonly DueNotice[],
  device: ReminderDevice,
  stopsOn: string | null,
): PushMessage {
  const [only] = notices;
  const oneMedicine = only && notices.every(({ medicineId }) => medicineId === only.medicineId);
  const followUp = group.kind === "follow_up";
  const verb = doseVerb(...notices.map(({ form }) => form));
  const amountOf = (notice: DueNotice) => amountWords(t, device.language, notice.amount, notice);
  const what =
    notices.length === 1 && only
      ? [
          followUp
            ? t("reminders.wasDue", {
                amount: amountOf(only),
                time: doseTime(group.dueAt, only.timeZone, device),
                context: verb,
              })
            : t(group.person === null ? "reminders.doseOne" : "reminders.amountOf", {
                amount: amountOf(only),
                name: only.name,
                context: verb,
              }),
        ]
      : notices
          .toSorted((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
          .map((notice) =>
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
    title: doseTitle(t, group, oneMedicine ? only.name : null, verb),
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

function lowStockTitle(t: Translate, name: string | null, person: string | null) {
  if (person === null) {
    return name === null ? t("reminders.lowStockMany") : t("reminders.lowStockOne", { name });
  }
  return name === null
    ? t("reminders.lowStockForMany", { person })
    : t("reminders.lowStockForOne", { person, name });
}

export function lowStockNotice(
  t: Translate,
  medicines: readonly { id: string; name: string }[],
  person: string | null,
  device: ReminderDevice,
): PushMessage {
  const all = names(medicines);
  const [only] = all;
  const one = all.length === 1 && only !== undefined;
  return {
    kind: "alert",
    token: device.pushToken,
    title: lowStockTitle(t, one ? only : null, person),
    body: one ? null : listed(t, all),
    level: "time-sensitive",
    category: null,
    data: { kind: "low_stock", medicineIds: medicines.map(({ id }) => id) },
  };
}

export function courseEndNotice(
  t: Translate,
  medicine: { id: string; name: string },
  person: string | null,
  device: ReminderDevice,
): PushMessage {
  return {
    kind: "alert",
    token: device.pushToken,
    title:
      person === null
        ? t("reminders.courseEnd", { name: medicine.name })
        : t("reminders.courseEndFor", { person, name: medicine.name }),
    body: t("reminders.courseEndBody"),
    level: "time-sensitive",
    category: null,
    data: { kind: "course_end", medicineId: medicine.id },
  };
}
