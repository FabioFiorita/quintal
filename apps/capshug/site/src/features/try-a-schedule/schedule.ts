import type { Schedule } from "@capshug/contracts";
import { doseVerb } from "@capshug/contracts/rules";
import type { Medicine } from "../packs/pack.ts";

export const scheduleChoices = ["daily", "weekdays", "hours", "as_needed"] as const;
export type ScheduleChoice = (typeof scheduleChoices)[number];

export interface Day {
  readonly medicine: Medicine;
  readonly times: readonly string[];
  readonly taken: readonly (string | null)[];
}

const started = { startsOn: "2026-01-05", label: null, effectiveFrom: "2026-01-05T00:00:00.000Z" };

export const examples: Readonly<Record<ScheduleChoice, Medicine>> = {
  daily: {
    verb: doseVerb("pill"),
    schedule: {
      ...started,
      id: "daily",
      kind: "times",
      times: [
        { time: "08:00", amount: 1 },
        { time: "20:00", amount: 1 },
      ],
      every: 1,
      unit: "day",
      weekdays: null,
      cycle: null,
    },
    stock: 14,
    packSize: 20,
    box: 10,
  },
  weekdays: {
    verb: doseVerb("capsule"),
    schedule: {
      ...started,
      id: "weekdays",
      kind: "times",
      times: [{ time: "09:00", amount: 1 }],
      every: 1,
      unit: "week",
      weekdays: [1, 3, 5],
      cycle: null,
    },
    stock: 8,
    packSize: 10,
    box: 10,
  },
  hours: {
    verb: doseVerb("capsule"),
    schedule: {
      ...started,
      id: "hours",
      kind: "interval",
      everyHours: 8,
      first: { time: "06:00", amount: 1 },
    },
    stock: 26,
    packSize: 30,
    box: 30,
  },
  as_needed: {
    verb: doseVerb("pill"),
    schedule: { ...started, id: "as_needed", kind: "as_needed" },
    stock: 10,
    packSize: 10,
    box: 10,
  },
};

const takenFirst: Readonly<Record<ScheduleChoice, number>> = {
  daily: 1,
  weekdays: 0,
  hours: 1,
  as_needed: 0,
};

function minutes(time: string) {
  const [hours = 0, rest = 0] = time.split(":").map(Number);
  return hours * 60 + rest;
}

function wallTime(total: number) {
  const hours = String(Math.floor(total / 60)).padStart(2, "0");
  return `${hours}:${String(total % 60).padStart(2, "0")}`;
}

export function dayTimes(schedule: Schedule): readonly string[] {
  switch (schedule.kind) {
    case "times":
      return schedule.times.map(({ time }) => time);
    case "interval":
    case "after_last": {
      const times: string[] = [];
      for (let at = minutes(schedule.first.time); at < 24 * 60; at += schedule.everyHours * 60) {
        times.push(wallTime(at));
      }
      return times;
    }
    case "as_needed":
      return [];
  }
}

export function openDay(choice: ScheduleChoice): Day {
  const medicine = examples[choice];
  const times = dayTimes(medicine.schedule);
  return {
    medicine,
    times,
    taken: times.map((time, index) => (index < takenFirst[choice] ? time : null)),
  };
}

export function take(day: Day, index: number | null, now: string): Day {
  const { medicine } = day;
  if (medicine.stock <= 0) return day;
  const used = { ...medicine, stock: medicine.stock - 1 };
  if (index === null) return { ...day, medicine: used, taken: [...day.taken, now] };
  if (day.taken[index] !== null || index >= day.times.length) return day;
  return {
    ...day,
    medicine: used,
    taken: day.taken.map((at, position) => (position === index ? now : at)),
  };
}

export function refill(day: Day): Day {
  const stock = day.medicine.stock + day.medicine.box;
  return { ...day, medicine: { ...day.medicine, stock, packSize: stock } };
}

export function dosesLeft(day: Day) {
  return day.times.filter((_, index) => day.taken[index] === null).length;
}
