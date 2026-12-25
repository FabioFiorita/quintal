import { dayAndMonth } from "@quintal/i18n/days";
import {
  doseCategories,
  doseVerb,
  localDueOf,
  takeWindow,
  type DoseVerb,
  type PushData,
} from "@capshug/contracts";
import type { Translate } from "@capshug/i18n";
import { writeTime } from "@capshug/i18n/dates";
import { amountWords, listText } from "@capshug/i18n/medicine-words";
import type { PushMessage } from "../../integrations/push/messages.ts";
import {
  interruptionLevel,
  type DueNotice,
  type NoticeGroup,
  type ReminderDevice,
} from "./notices.pure.ts";

function names(notices: readonly { name: string }[]) {
  return [...new Set(notices.map(({ name }) => name))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: "base" }),
  );
}

function doseTime(dueAt: string, timeZone: string, { language }: ReminderDevice) {
  return writeTime(language, localDueOf(dueAt, timeZone).slice(11), null);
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
            : group.person === null
              ? t("reminders.doseOne", { amount: amountOf(only), name: only.name, context: verb })
              : t("reminders.amountOf", { amount: amountOf(only), name: only.name }),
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
      ...(stopsOn === null
        ? []
        : [t("reminders.stopsOn", { date: dayAndMonth(device.language, stopsOn) })]),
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
    body: one ? null : listText(t, all),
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
