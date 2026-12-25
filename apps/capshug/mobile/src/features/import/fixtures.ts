import type { OldRow } from "@quintal/import/device";
import type { OldAppFixture } from "@quintal/import/device/local";
import { oldCapshug4Store, oldCapshugDatabase, oldCapshugFlags } from "./find.ts";

const october = (day: number, hour = 11, minute = 0) =>
  `2026-10-${String(day).padStart(2, "0")} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00.000`;

const id = (n: number) => `6f1c1b2a-0000-4000-8000-${String(n).padStart(12, "0")}`;

function medication(n: number, fields: Partial<OldRow>): OldRow {
  return {
    id: id(n),
    created_at: october(1),
    name: "",
    form: "pill",
    strength: null,
    notes: null,
    icon: "pills",
    color: 0x5856d6ff,
    remaining_quantity: 0,
    schedule_type: "regularly",
    treatment_ends_on: null,
    treatment_ends_at_quantity: null,
    status: "active",
    paused_until: null,
    delivery: "notification",
    missed_doses_ignored_before: null,
    ...fields,
  };
}

function plan(n: number, medicine: number, fields: Partial<OldRow>): OldRow {
  return {
    id: id(n),
    medication_id: id(medicine),
    created_at: october(1),
    starts_at: october(1),
    frequency: "everyDay",
    dosage: 1,
    label: null,
    effective_from: null,
    ends_at: null,
    schedule_type: "regularly",
    ...fields,
  };
}

function dose(n: number, medicine: number, fields: Partial<OldRow>): OldRow {
  return {
    id: id(n),
    medication_id: id(medicine),
    schedule_plan_id: null,
    created_at: october(1),
    scheduled_date: null,
    ingested_date: null,
    dosage: 1,
    status: "taken",
    legacy: 0,
    legacy_outcome: null,
    ...fields,
  };
}

function refill(n: number, medicine: number, fields: Partial<OldRow>): OldRow {
  return {
    id: id(n),
    medication_id: id(medicine),
    created_at: october(1),
    date: october(1),
    price: null,
    quantity: 30,
    legacy: 0,
    ...fields,
  };
}

const badge = (n: number, kind: string, earned: string): OldRow => ({
  id: `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`,
  kind,
  created_at: earned,
  earned_at: earned,
});

const everydayMedicines = {
  medications: [
    medication(1, {
      name: "Losartana",
      strength: "50 mg",
      remaining_quantity: 28,
      color: 0x5856d6ff,
    }),
    medication(2, {
      created_at: october(2),
      name: "Ibuprofeno",
      form: "capsule",
      schedule_type: "asNeeded",
      color: 0xff3b30ff,
      remaining_quantity: 18,
    }),
    medication(3, {
      created_at: october(3),
      name: "Insulina",
      form: "injection",
      delivery: "critical",
      color: 0x32ade6ff,
      remaining_quantity: 300,
    }),
    medication(4, {
      created_at: october(4),
      name: "Vitamina D",
      form: "drops",
      schedule_type: "afterCompletion",
      status: "paused",
      paused_until: "2027-01-01 03:00:00.000",
      color: 0xffcc00ff,
      remaining_quantity: 10,
    }),
    medication(5, {
      created_at: october(5),
      name: "Amoxicilina",
      form: "capsule",
      status: "archived",
      color: 0x34c759ff,
      remaining_quantity: 0,
    }),
  ],
  schedule_plans: [
    plan(101, 1, { starts_at: october(1, 11), frequency: "everyDay" }),
    plan(102, 1, { starts_at: october(1, 23), frequency: "everyDay" }),
    plan(103, 3, {
      starts_at: october(3, 10),
      frequency: "everyEightHours",
      dosage: 10,
      ends_at: october(10, 10),
    }),
    plan(104, 3, {
      starts_at: october(10, 10),
      frequency: "everyTwelveHours",
      dosage: 12,
      effective_from: october(10, 10),
    }),
    plan(105, 4, {
      starts_at: october(4, 12),
      frequency: "everyTwoWeeks",
      dosage: 2,
      schedule_type: "afterCompletion",
    }),
    plan(106, 5, {
      starts_at: october(5, 12),
      frequency: "everyEightHours",
      ends_at: october(8, 12),
    }),
  ],
  ingestions: [
    dose(201, 1, {
      schedule_plan_id: id(101),
      scheduled_date: october(2, 11),
      ingested_date: october(2, 11, 5),
    }),
    dose(202, 1, { schedule_plan_id: id(101), scheduled_date: october(3, 11), status: "skipped" }),
    dose(203, 1, {
      schedule_plan_id: id(102),
      scheduled_date: october(3, 23),
      ingested_date: october(4, 0, 10),
    }),
    dose(204, 1, {
      legacy: 1,
      legacy_outcome: "late",
      ingested_date: "2026-05-01 12:00:00.000",
    }),
    dose(205, 2, { ingested_date: october(5, 15), dosage: 2 }),
    dose(206, 3, {
      schedule_plan_id: id(103),
      scheduled_date: october(5, 10),
      ingested_date: october(5, 10, 2),
      dosage: 10,
    }),
    dose(207, 3, {
      schedule_plan_id: id(103),
      scheduled_date: october(5, 18),
      status: "skipped",
      dosage: 10,
    }),
    dose(208, 3, {
      schedule_plan_id: id(104),
      scheduled_date: october(11, 10),
      ingested_date: october(11, 10),
      dosage: 12,
    }),
    dose(209, 5, {
      schedule_plan_id: id(106),
      scheduled_date: october(6, 12),
      ingested_date: october(6, 12, 30),
    }),
    dose(210, 5, { schedule_plan_id: id(106), scheduled_date: october(6, 20), status: "skipped" }),
  ],
  refills: [
    refill(301, 1, { date: october(1), price: 24.9, quantity: 30 }),
    refill(302, 3, { date: october(3), quantity: 300 }),
  ],
  earned_achievements: [
    badge(18, "takenTotal10", october(20)),
    badge(10, "onTimeStreak3", october(4)),
  ],
};

const fiveZeroZeroMedication = (row: OldRow) => {
  const { missed_doses_ignored_before: _missedDosesIgnoredBefore, ...kept } = row;
  return kept;
};

const fiveZeroZeroPlan = (row: OldRow) => {
  const {
    effective_from: _effectiveFrom,
    ends_at: _endsAt,
    schedule_type: _scheduleType,
    ...kept
  } = row;
  return kept;
};

const fiveZeroZeroMedicines = {
  medications: everydayMedicines.medications.map(fiveZeroZeroMedication),
  schedule_plans: everydayMedicines.schedule_plans
    .filter((row) => row.ends_at === null)
    .map(fiveZeroZeroPlan),
  ingestions: everydayMedicines.ingestions.filter(
    (row) => row.schedule_plan_id !== id(103) && row.schedule_plan_id !== id(106),
  ),
  refills: everydayMedicines.refills,
  earned_achievements: everydayMedicines.earned_achievements,
};

export const untidyMedicines = {
  medications: [
    medication(1, { name: "   ", form: "lozenge", remaining_quantity: -4, status: "on_hold" }),
    medication(2, { name: "x".repeat(130), strength: "  ", notes: "n".repeat(2_050) }),
  ],
  schedule_plans: [
    plan(101, 1, { dosage: 0, label: "   " }),
    plan(102, 2, { frequency: "everyFortnight" }),
    plan(103, 2, { frequency: "everyDay", dosage: 2_000 }),
  ],
  ingestions: [
    dose(201, 1, {
      schedule_plan_id: id(101),
      scheduled_date: october(2),
      ingested_date: october(2),
      dosage: 0,
    }),
    dose(202, 1, {
      schedule_plan_id: id(101),
      scheduled_date: october(2),
      ingested_date: october(2, 11, 0),
    }),
    dose(203, 2, { scheduled_date: october(3), status: "skipped" }),
    dose(204, 2, { ingested_date: october(3), status: "postponed" }),
  ],
  refills: [refill(301, 1, { quantity: 0 }), refill(302, 2, { price: 12.5, quantity: 10 })],
  earned_achievements: [badge(99, "secretBadge", october(9))],
};

const settled = { [oldCapshugFlags.moved]: true, [oldCapshugFlags.offered]: true };

const capshug4Medicines = { ZMEDICATION: [{ Z_PK: 1, ZNAME: "Losartana" }] };

export const oldCapshugPhones = {
  everyday: { files: { [oldCapshugDatabase]: everydayMedicines }, settings: settled },
  fiveZeroZero: { files: { [oldCapshugDatabase]: fiveZeroZeroMedicines }, settings: {} },
  untidy: { files: { [oldCapshugDatabase]: untidyMedicines }, settings: settled },
  skippedMove: {
    files: { [oldCapshugDatabase]: everydayMedicines },
    settings: { [oldCapshugFlags.moved]: false, [oldCapshugFlags.offered]: true },
  },
  fourOnly: { files: { [oldCapshug4Store]: capshug4Medicines }, settings: {} },
  none: { files: {}, settings: {} },
} satisfies Record<string, OldAppFixture>;

export type OldCapshugPhone = keyof typeof oldCapshugPhones;

export const capshug4StillOnDevice: OldAppFixture = {
  files: {
    [oldCapshugDatabase]: everydayMedicines,
    [oldCapshug4Store]: capshug4Medicines,
  },
  settings: {},
};

export const capshug4EmptyStore: OldAppFixture = {
  ...capshug4StillOnDevice,
  files: { ...capshug4StillOnDevice.files, [oldCapshug4Store]: {} },
};

export const skippedMoveNothingYet: OldAppFixture = {
  ...oldCapshugPhones.skippedMove,
  files: { [oldCapshugDatabase]: {} },
};

export const asNeededPhone: OldAppFixture = {
  files: {
    [oldCapshugDatabase]: {
      medications: everydayMedicines.medications.filter(
        ({ schedule_type }) => schedule_type === "asNeeded",
      ),
    },
  },
  settings: settled,
};

export const weeklyPhone: OldAppFixture = {
  files: {
    [oldCapshugDatabase]: {
      medications: [
        medication(1, { name: "Vitamina D", remaining_quantity: 8 }),
        medication(2, { name: "Metotrexato", remaining_quantity: 40 }),
        medication(3, { name: "Ômega 3", remaining_quantity: 20 }),
      ],
      schedule_plans: [
        plan(101, 1, { starts_at: october(5, 11), frequency: "everyWeek" }),
        plan(102, 2, { starts_at: october(5, 10), frequency: "everyWeek", dosage: 4 }),
        plan(103, 2, { starts_at: october(8, 10), frequency: "everyWeek", dosage: 4 }),
        plan(104, 3, { starts_at: october(6, 2, 30), frequency: "everyWeek" }),
      ],
      ingestions: [],
      refills: [],
      earned_achievements: [],
    },
  },
  settings: oldCapshugPhones.everyday.settings,
};

export const phoneWith = (medicines: number): OldAppFixture => ({
  files: {
    [oldCapshugDatabase]: {
      medications: Array.from({ length: medicines }, (_, index) =>
        medication(index, { name: `Medicine ${index}`, schedule_type: "asNeeded" }),
      ),
    },
  },
  settings: settled,
});
