import type { MedicineReading } from "@capshug/contracts";

type Read = MedicineReading["medicines"][number];

export const sampleSentence = "Losartana 50 mg, 1 comprimido às 8h e às 20h";

export const sampleBoxPhoto =
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U";

function read(overrides: Partial<Read>): Read {
  return {
    name: null,
    strength: null,
    form: "pill",
    unit: "count",
    amount: 1,
    times: [],
    everyHours: null,
    courseDays: null,
    boxSize: null,
    notes: null,
    ...overrides,
  };
}

export const sampleReadings: readonly MedicineReading[] = [
  { medicines: [read({ name: "Losartana", strength: "50 mg", times: ["08:00", "20:00"] })] },
  {
    medicines: [
      read({ name: "Metformina", strength: "850 mg", times: ["07:00", "19:00"] }),
      read({ name: "Sinvastatina", strength: "20 mg", times: ["22:00"] }),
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
