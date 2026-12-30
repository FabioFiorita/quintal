import type { CapshugSandbox } from "../src/sandbox.ts";
import {
  chapterWritingRequest,
  type ChapterFact,
  type CreateMedicine,
  type ScheduleInput,
} from "@capshug/contracts";
import { localDateOf, localDueOf, wallTimeOn } from "@capshug/contracts/rules";
import { permissionGiven } from "@quintal/ai/client";
import type { Locale } from "@quintal/i18n/locales";

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const historyDays = 84;

export interface SampleClock {
  hoursBack: number;
}

function calendarIn(timeZone: string) {
  const fromNow = (length: number) => new Date(Date.now() + length).toISOString();
  const localDay = (offset: number) => localDateOf(fromNow(offset * day), timeZone);
  return {
    localDay,
    at: (offset: number, time: string) => wallTimeOn(localDay(offset), time, timeZone),
    minutesFromNow: (minutes: number) => {
      const [date = "", time = ""] = localDueOf(fromNow(minutes * minute), timeZone).split("T");
      const [hours, past] = time.split(":");
      const toFive = String(Math.floor(Number(past) / 5) * 5).padStart(2, "0");
      return { date, time: `${hours}:${toFive}` };
    },
  };
}

const hoursAgo = (instant: string) => (Date.now() - Date.parse(instant)) / hour;

async function takeSampleHistory(client: CapshugSandbox, medicineId: string, clock: SampleClock) {
  const { at, localDay } = calendarIn(client.timeZone());
  const samplesHoursBack = clock.hoursBack;
  for (let offset = 1 - historyDays; offset < 0; offset += 1) {
    clock.hoursBack = hoursAgo(at(offset, "22:00"));
    await client.widgetSnapshot();
    if (localDay(offset).endsWith("-01")) await client.runJobs();
    if (Math.abs(offset) % 11 === 0) continue;
    const { doses } = await client.history(localDay(offset));
    const dose = doses.find((found) => found.medicineId === medicineId);
    if (!dose) continue;
    await client.editDose(dose.id, {
      version: dose.version,
      status: "taken",
      takenAt: at(offset, Math.abs(offset) % 7 === 3 ? "10:30" : "08:05"),
    });
  }
  clock.hoursBack = samplesHoursBack;
}

export async function addSampleMedicines(
  client: CapshugSandbox,
  language: Locale,
  clock: SampleClock,
) {
  const { at, localDay, minutesFromNow } = calendarIn(client.timeZone());
  const daily = (times: string[], amount = 1, startsOn = localDay(0)): ScheduleInput => ({
    id: client.newId(),
    kind: "times",
    startsOn,
    times: times.map((time) => ({ time, amount })),
    every: 1,
    unit: "day",
  });
  const asNeeded = (): ScheduleInput => ({
    id: client.newId(),
    kind: "as_needed",
    startsOn: localDay(0),
  });
  const add = (medicine: Omit<CreateMedicine, "id">) =>
    client.createMedicine({ id: client.newId(), ...medicine });
  const correct = (medicineId: string, count: number) =>
    client.recordStock(medicineId, { id: client.newId(), kind: "adjust", count });

  const samplesHoursBack = clock.hoursBack;
  clock.hoursBack = hoursAgo(at(1 - historyDays, "07:00"));
  await client.registerDevice({
    id: client.newId(),
    platform: "ios",
    pushToken: "ExponentPushToken[ipad]",
    language,
    criticalAlertsEnabled: false,
  });
  const losartana = await add({
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    color: "blue",
    boxSize: 30,
    stock: historyDays + 30,
    schedules: [daily(["08:00"], 1, localDay(1 - historyDays))],
  });
  clock.hoursBack = samplesHoursBack;
  await takeSampleHistory(client, losartana.id, clock);
  await correct(losartana.id, 24);
  await add({
    name: "Metformina",
    strength: "850 mg",
    form: "pill",
    color: "green",
    stock: 9,
    schedules: [daily(["08:00", "20:00"])],
  });
  await add({
    name: "Amoxicilina",
    strength: "500 mg",
    form: "capsule",
    color: "orange",
    stock: 21,
    courseEndsAt: at(7, "00:00"),
    schedules: [daily(["08:00", "16:00", "23:00"])],
  });
  const syrup = await add({
    name: "Xarope de guaco",
    form: "liquid",
    color: "teal",
    stock: 100,
    schedules: [daily(["08:00", "14:00", "20:00"], 5)],
  });
  await correct(syrup.id, 95);
  await add({
    name: "Pomada de calêndula",
    form: "cream",
    color: "pink",
    stock: 30,
    schedules: [asNeeded()],
  });
  await add({
    name: "Aerolin",
    strength: "100 mcg",
    form: "inhaler",
    color: "sky",
    stock: 200,
    schedules: [asNeeded()],
  });
  await add({
    name: "Vitamina D",
    strength: "2000 UI",
    form: "capsule",
    color: "amber",
    stock: 90,
    schedules: [daily(["09:00"])],
  });
  await add({
    name: "Dipirona",
    strength: "1 g",
    form: "pill",
    color: "red",
    schedules: [asNeeded()],
  });
  await add({
    name: "Omeprazol",
    strength: "20 mg",
    form: "capsule",
    color: "violet",
    stock: 0,
    schedules: [daily(["07:00"])],
  });
  const paused = await add({
    name: "Clonazepam",
    strength: "0,5 mg",
    form: "pill",
    color: "stone",
    stock: 20,
    schedules: [daily(["22:00"])],
  });
  await client.pauseMedicine(paused.id, { until: null });
  await add({
    name: "Prednisona",
    strength: "20 mg",
    form: "pill",
    color: "red",
    stock: 4,
    courseEndsAt: at(0, "00:00"),
    schedules: [daily(["08:00"], 1, localDay(-5))],
  });
  await add({
    name: "Atenolol",
    strength: "25 mg",
    form: "pill",
    color: "pink",
    stock: 30,
    schedules: [
      {
        id: client.newId(),
        kind: "times",
        startsOn: localDay(0),
        times: [-180, -60, 120].map((minutes) => ({
          time: minutesFromNow(minutes).time,
          amount: 1,
        })),
        every: 1,
        unit: "day",
      },
    ],
  });
  const veryLate = minutesFromNow(-450);
  await add({
    name: "Paracetamol",
    strength: "750 mg",
    form: "pill",
    color: "sky",
    stock: 20,
    schedules: [
      {
        id: client.newId(),
        kind: "interval",
        startsOn: veryLate.date,
        everyHours: 8,
        first: { time: veryLate.time, amount: 1 },
      },
    ],
  });
  await add({
    name: "Losartana Potássica + Hidroclorotiazida 50 mg + 12,5 mg comprimidos revestidos",
    form: "pill",
    color: "violet",
    stock: 28,
    schedules: [daily(["08:00"])],
  });
}

const sampleParts = {
  en: { morning: "Mornings", afternoon: "Afternoons", evening: "Evenings", night: "Nights" },
  "pt-BR": {
    morning: "As manhãs",
    afternoon: "As tardes",
    evening: "As noites",
    night: "As madrugadas",
  },
} as const;

function sampleWeekday(language: Locale, weekday: number) {
  const name = new Intl.DateTimeFormat(language, { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, 10, 29 + weekday)),
  );
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

function sampleSentence(language: Locale, fact: ChapterFact) {
  const english = language === "en";
  switch (fact.kind) {
    case "longestStreak":
      return english
        ? `Your longest run was ${fact.streakDays} days in a row with every dose on time.`
        : `Sua maior sequência foi de ${fact.streakDays} dias seguidos com todas as doses no horário.`;
    case "bestTimeOfDay":
      return english
        ? `${sampleParts.en[fact.partOfDay]} are when you're steadiest, with ${fact.onTimePercent}% on time.`
        : `${sampleParts["pt-BR"][fact.partOfDay]} são seu horário mais constante, com ${fact.onTimePercent}% no horário.`;
    case "hardestWeekday":
      return english
        ? `${sampleWeekday("en", fact.weekday)} is the hardest day, with ${fact.onTimePercent}% on time.`
        : `${sampleWeekday("pt-BR", fact.weekday)} é o dia mais difícil, com ${fact.onTimePercent}% no horário.`;
    case "mostMissed":
      return english
        ? `${fact.name} is the one that slips most often, ${fact.missed} times so far.`
        : `${fact.name} é o que mais escapa, ${fact.missed} vezes até agora.`;
    case "steadiestMedicine":
      return english
        ? `${fact.name} is your steadiest, with ${fact.onTimePercent}% on time.`
        : `${fact.name} é o seu mais constante, com ${fact.onTimePercent}% no horário.`;
    case "onTimeShare":
      return english
        ? `${fact.onTimePercent}% of your ${fact.doses} doses were on time.`
        : `${fact.onTimePercent}% das suas ${fact.doses} doses foram no horário.`;
  }
}

export async function writeSampleRhythm(
  client: CapshugSandbox,
  language: Locale,
  write: (prompt: string, sentences: string[]) => void,
) {
  const answer = (facts: ChapterFact[]) =>
    write(
      chapterWritingRequest(facts, language).prompt,
      facts.map((fact) => sampleSentence(language, fact)),
    );
  const { localDay } = calendarIn(client.timeZone());
  const lastMonth = localDay(-Number(localDay(0).slice(8))).slice(0, 7);
  const { facts } = await client.rhythmMonth(lastMonth);
  answer(facts);
  const permission = permissionGiven({ enabled: true, consented: true });
  if (permission) await client.writeMonth(lastMonth, permission);
  const { chapters } = await client.rhythmProfile();
  for (const chapter of chapters) answer(chapter.facts);
}
