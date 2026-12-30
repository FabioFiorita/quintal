import type { MedicineMessage, MedicineReading, MessageReading } from "@capshug/contracts";

type Read = MedicineReading["medicines"][number];

export const sampleSentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";

export const sampleBoxPhoto =
  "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";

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

export function sampleReply({ text, soFar = [] }: MedicineMessage): MessageReading {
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
