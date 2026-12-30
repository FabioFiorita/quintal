import type { MedicineReading, MedicineSoFar, MessageReading } from "@capshug/contracts";

type Read = MedicineReading["medicines"][number];

type Given = Partial<Omit<Read, "times">> & { times?: readonly string[] };

function read({ times = [], ...overrides }: Given): Read {
  return {
    name: null,
    strength: null,
    form: "pill",
    unit: "count",
    amount: 1,
    times: times.map((time) => ({ written: time, time })),
    asNeeded: false,
    repeats: null,
    everyHours: null,
    courseDays: null,
    boxSize: null,
    stock: null,
    notes: null,
    ...overrides,
  };
}

export const sampleReadings: readonly MedicineReading[] = [
  { medicines: [read({ name: "Losartana", strength: "50 mg", times: ["08:00", "20:00"] })] },
  {
    medicines: [
      read({ name: "Metformina", strength: "850 mg", times: ["07:00", "19:00"] }),
      read({
        name: "Alendronato",
        strength: "70 mg",
        times: ["07:00"],
        repeats: { every: 1, unit: "week", weekdays: [1], daysOn: null, daysOff: null },
      }),
      read({
        name: "Amoxicilina",
        strength: "500 mg",
        form: "capsule",
        everyHours: 8,
        times: ["06:00"],
        courseDays: 7,
      }),
    ],
  },
  { medicines: [read({ name: "Dipirona", strength: "500 mg", amount: null })] },
];

const sampleMedicines: readonly { word: RegExp; medicine: Given }[] = [
  { word: /losartana?/i, medicine: { name: "Losartana", strength: "50 mg" } },
  { word: /metformina?/i, medicine: { name: "Metformina", strength: "850 mg" } },
  { word: /vitamina? d/i, medicine: { name: "Vitamina D", form: "capsule" } },
];

function timesIn(text: string) {
  return [...text.matchAll(/(\d{1,2})(?::(\d{2}))? ?(h|am|pm)/gi)].map(
    ([, hour, minutes, half]) => {
      const afternoon = half?.toLowerCase() === "pm" && Number(hour) < 12 ? 12 : 0;
      return `${String(Number(hour) + afternoon).padStart(2, "0")}:${minutes ?? "00"}`;
    },
  );
}

function amountIn(text: string) {
  const [, amount] =
    /(\d+) (?:comprimidos?|cápsulas?|pills?|capsules?|de cada|of each)/i.exec(text) ?? [];
  return amount === undefined ? null : Number(amount);
}

function medicinesIn(text: string) {
  const named = sampleMedicines
    .map(({ word, medicine }) => ({ at: text.search(word), medicine }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at);
  return named.map(({ at, medicine }, index) => {
    const own = text.slice(at, named[index + 1]?.at);
    return read({ ...medicine, times: timesIn(own), amount: amountIn(own) ?? amountIn(text) });
  });
}

function saidIn(prompt: string) {
  const lines = prompt.split("\n");
  const listed = lines.flatMap((line) => /^\d+\. (\{.*\})$/.exec(line)?.[1] ?? []);
  return {
    text: lines.at(-1) ?? "",
    soFar: listed.map((medicine) => JSON.parse(medicine) as MedicineSoFar),
  };
}

export function sampleReply(prompt: string): MessageReading {
  const { text, soFar } = saidIn(prompt);
  const answer = { medicines: [], removed: [], healthQuestion: false };
  if (text.trim().endsWith("?")) return { ...answer, healthQuestion: true };
  const named = medicinesIn(text);
  if (/\b(tira|tire|remove)\b/i.test(text)) {
    const names = named.map(({ name }) => name);
    const removed = soFar.flatMap(({ name }, index) => (names.includes(name) ? [index + 1] : []));
    return { ...answer, removed };
  }
  const [first] = soFar;
  if (named.length > 0 || first === undefined) {
    return { ...answer, medicines: named.map((medicine) => ({ ...medicine, changes: null })) };
  }
  const times = timesIn(text);
  const corrected = {
    ...read({
      ...first,
      repeats: null,
      times: times.length > 0 ? times : first.times,
      amount: amountIn(text) ?? first.amount,
    }),
    changes: 1,
  };
  return { ...answer, medicines: [corrected] };
}
