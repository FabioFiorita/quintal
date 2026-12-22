import type { MedicineReading, MessageReading } from "./schemas.ts";

export type MedicineRead = MedicineReading["medicines"][number];

export function read(overrides: Partial<MedicineRead> = {}): MedicineRead {
  return {
    name: "Losartana",
    strength: "50 mg",
    form: "pill",
    unit: "count",
    amount: 1,
    times: ["08:00", "20:00"],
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

export function messageRead(
  medicines: readonly (MedicineRead & { changes?: number })[],
  rest: Partial<Omit<MessageReading, "medicines">> = {},
): MessageReading {
  return {
    medicines: medicines.map((medicine) => ({ changes: null, ...medicine })),
    removed: [],
    healthQuestion: false,
    ...rest,
  };
}
