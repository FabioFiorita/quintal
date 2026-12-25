import type {
  ChapterFact,
  CreateMedicine,
  ReportLanguage,
  ScheduleInput,
} from "@capshug/contracts";
import type { LocalCapshugClient } from "@capshug/client/local";

const day = 86_400_000;
const minute = 60_000;

function localDay(offset: number) {
  const date = new Date(Date.now() + offset * day);
  return new Intl.DateTimeFormat("en-CA").format(date);
}

function minutesFromNow(minutes: number) {
  const date = new Date(Date.now() + minutes * minute);
  const pad = (value: number) => String(value).padStart(2, "0");
  return {
    date: new Intl.DateTimeFormat("en-CA").format(date),
    time: `${pad(date.getHours())}:${pad(Math.floor(date.getMinutes() / 5) * 5)}`,
  };
}

function startOfLocalDay(offset: number) {
  const date = new Date(Date.now() + offset * day);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
}

const historyDays = 84;
const hour = 3_600_000;

function hoursAgo(instant: string) {
  return (Date.now() - Date.parse(instant)) / hour;
}

function atLocal(offset: number, time: string) {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const date = new Date(Date.now() + offset * day);
  date.setHours(hours, minutes, 0, 0);
  return date.toISOString();
}

export interface SampleClock {
  hoursBack: number;
}

async function takeSampleHistory(
  client: LocalCapshugClient,
  medicineId: string,
  clock: SampleClock,
) {
  const samplesHoursBack = clock.hoursBack;
  for (let offset = 1 - historyDays; offset < 0; offset += 1) {
    clock.hoursBack = hoursAgo(atLocal(offset, "22:00"));
    const date = localDay(offset);
    await client.widgetSnapshot();
    if (Math.abs(offset) % 11 === 0) continue;
    const { doses } = await client.history(date);
    const dose = doses.find((found) => found.medicineId === medicineId);
    if (!dose) continue;
    await client.editDose(dose.id, {
      version: dose.version,
      status: "taken",
      takenAt: atLocal(offset, Math.abs(offset) % 7 === 3 ? "10:30" : "08:05"),
    });
  }
  clock.hoursBack = samplesHoursBack;
}

export async function addSampleMedicines(client: LocalCapshugClient, clock: SampleClock) {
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
  clock.hoursBack = hoursAgo(atLocal(1 - historyDays, "07:00"));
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
    courseEndsAt: startOfLocalDay(7),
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
    courseEndsAt: startOfLocalDay(0),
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

function sampleWeekday(language: ReportLanguage, weekday: number) {
  const name = new Intl.DateTimeFormat(language, { weekday: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(2026, 10, 29 + weekday)),
  );
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

function sampleSentence(language: ReportLanguage, fact: ChapterFact) {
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

export async function writeSampleChapters(client: LocalCapshugClient, language: string) {
  const writing = language.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  const { chapters } = await client.rhythmProfile();
  for (const { facts } of chapters) {
    client.chapterModel.answer({ sentences: facts.map((fact) => sampleSentence(writing, fact)) });
  }
}

export async function writeSampleMonth(client: LocalCapshugClient, language: string) {
  const writing = language.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  const lastMonth = localDay(-new Date().getDate()).slice(0, 7);
  const summary = await client.summarizeMonth(lastMonth);
  if (summary === null) return;
  client.chapterModel.answer({
    sentences: summary.facts.map((fact) => sampleSentence(writing, fact)),
  });
  await client.writeMonth(lastMonth);
}
