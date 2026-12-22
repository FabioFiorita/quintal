import { expect, test } from "vitest";
import { noticeGroups, personKey, type DueNotice } from "./notices.pure.ts";

const dueAt = "2026-12-04T11:00:00.000Z";
const later = "2026-12-04T11:30:00.000Z";
const snoozedUntil = "2026-12-04T11:06:00.000Z";

const notice: DueNotice = {
  doseId: "dose",
  version: 1,
  accountId: "account",
  personId: "holder",
  person: null,
  medicineId: "medicine",
  name: "Losartana",
  form: "pill",
  unit: "count",
  amount: 1,
  timeZone: "America/Sao_Paulo",
  alert: "notification",
  dueAt,
  missedAt: null,
  scheduleKind: "interval",
  nextDoseAt: null,
  nextNotifyAt: dueAt,
  snoozedUntil: null,
  takeable: true,
};

const keys = (person: Pick<DueNotice, "personId" | "person">) =>
  [
    { nextNotifyAt: dueAt },
    { nextNotifyAt: later },
    { nextNotifyAt: snoozedUntil, snoozedUntil },
  ].flatMap((times) =>
    noticeGroups([{ ...notice, ...person, ...times }], times.nextNotifyAt).map(({ key }) => key),
  );

test("PPL-2: the holder's reminders keep the keys they had before accounts held several people, so none is sent twice", () => {
  const holder = { personId: "holder", person: null };
  expect(keys(holder)).toEqual([`due:${dueAt}`, `follow_up:${dueAt}`, `snooze:${snoozedUntil}`]);
  expect(personKey("low_stock:2026-12-04", holder)).toBe("low_stock:2026-12-04");
});

test("PPL-2: another person's reminders have keys of their own", () => {
  expect(keys({ personId: "mother", person: "Mãe" })).toEqual([
    `due:${dueAt}:mother`,
    `follow_up:${dueAt}:mother`,
    `snooze:${snoozedUntil}:mother`,
  ]);
});
