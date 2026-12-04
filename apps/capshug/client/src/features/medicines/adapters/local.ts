import {
  courseEndSchema,
  createMedicineSchema,
  doseChangesSchema,
  doseTiming,
  doseVersionsSchema,
  doseWindows,
  limits,
  medicineSchema,
  medicinesSchema,
  newMedicineDefaults,
  pauseMedicineSchema,
  scheduleErrorCodes,
  stockMovementInputSchema,
  takeAsNeededSchema,
  takeDosesSchema,
  timeZoneSchema,
  todayQuerySchema,
  todaySchema,
  unitFits,
  unitForForm,
  updateMedicineSchema,
  type ApiErrorCode,
  type CourseEnd,
  type CreateMedicine,
  type DoseVersions,
  type PauseMedicine,
  type StockMovementInput,
  type TakeAsNeeded,
  type TakeDoses,
  type UpdateMedicine,
} from "@capshug/contracts";
import {
  archiveMedicine,
  createDosesContext,
  createMedicine,
  deleteMedicine,
  isMissedBy,
  listMedicines,
  MedicinesError,
  pauseMedicine,
  readToday,
  recordStock,
  restoreMedicine,
  resumeMedicine,
  setCourseEnd,
  skipDoses,
  statusFor,
  takeAsNeeded,
  takeDoses,
  undoDoses,
  updateMedicine,
  type DoseRecord,
  type DoseStore,
  type MedicineRecord,
  type MedicineState,
  type MedicineStore,
  type Pause,
  type Person,
  type ScheduleRevision,
  type StockMark,
} from "@capshug/server/domain";
import { checkedOutput, localControls, stopIfAborted } from "@quintal/api/client/local";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import type { z } from "zod";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError, CapshugContractError } from "../../../errors.ts";
import { capshugAccount } from "../../account/setup.ts";

export interface CapshugClientSources {
  now(): string;
  newId(): string;
  timeZone(): string;
}

export interface LocalCapshugClientOptions
  extends
    Partial<Omit<CapshugClientSources, "newId">>,
    Pick<CapshugClientSources, "newId">,
    LocalAccountOptions {}

type Operation = keyof CapshugClient;

const localAccountId = "local-account";

interface StoredRevision extends ScheduleRevision {
  readonly medicineId: string;
}

interface StoredPause extends Pause {
  readonly medicineId: string;
}

interface StoredMovement {
  readonly id: string;
  readonly medicineId: string;
  readonly kind: "refill" | "adjust" | "dose";
  readonly quantity: number;
  readonly priceCents: number | null;
  readonly currency: string | null;
  readonly doseId: string | null;
}

type StoredDose = Omit<DoseRecord, "label">;

function fail(status: number, error: ApiErrorCode): never {
  throw new CapshugApiError(status, { error });
}

const isScheduleCode = (message: string): message is (typeof scheduleErrorCodes)[number] =>
  (scheduleErrorCodes as readonly string[]).includes(message);

function parse<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const code = result.error.issues.map(({ message }) => message).find(isScheduleCode);
  fail(400, code ?? "invalid_input");
}

function checked<Schema extends z.ZodType>(schema: Schema, value: unknown): z.output<Schema> {
  return checkedOutput(schema, value, (cause) => new CapshugContractError(200, cause));
}

async function refusing<Result>(work: () => Promise<Result>): Promise<Result> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof MedicinesError) fail(statusFor[error.code], error.code);
    throw error;
  }
}

const settled: readonly DoseRecord["status"][] = ["taken", "skipped", "missed"];

function inMemoryDatabase(newId: () => string) {
  let person: Person | undefined;
  let medicines: MedicineRecord[] = [];
  let schedules: StoredRevision[] = [];
  let pauses: StoredPause[] = [];
  let movements: StoredMovement[] = [];
  let doses: StoredDose[] = [];

  function withLabel(dose: StoredDose): DoseRecord {
    const label = schedules.find(({ id }) => id === dose.scheduleId)?.label ?? null;
    return { ...dose, label };
  }

  function revisionOf({ medicineId: _medicineId, ...revision }: StoredRevision): ScheduleRevision {
    return revision;
  }

  function anchorOf(seriesId: string) {
    return doses
      .filter((dose) => dose.seriesId === seriesId && settled.includes(dose.status))
      .map((dose) => (dose.status === "taken" ? (dose.takenAt ?? dose.dueAt) : dose.dueAt))
      .sort()
      .at(-1);
  }

  function stateOf(medicine: MedicineRecord, since: string): MedicineState {
    const own = schedules.filter(({ medicineId }) => medicineId === medicine.id);
    const current = own.filter(({ effectiveUntil }) => effectiveUntil === null);
    const recent = doses
      .filter(
        (dose) =>
          dose.medicineId === medicine.id && (dose.dueAt >= since || dose.status === "pending"),
      )
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
    const referenced = own.filter(({ id }) => recent.some(({ scheduleId }) => scheduleId === id));
    const anchors: Record<string, string> = {};
    for (const { seriesId, rule } of current) {
      const anchor = rule.kind === "after_last" ? anchorOf(seriesId) : undefined;
      if (anchor !== undefined) anchors[seriesId] = anchor;
    }
    let stockTotal = 0;
    const stockMarks: StockMark[] = [];
    for (const movement of movements.filter(({ medicineId }) => medicineId === medicine.id)) {
      stockTotal += movement.quantity;
      if (movement.kind !== "dose") {
        const { kind, priceCents, currency } = movement;
        stockMarks.push({ kind, totalAfter: stockTotal, priceCents, currency });
      }
    }
    const latestPause = pauses
      .filter(({ medicineId }) => medicineId === medicine.id)
      .reduce<StoredPause | null>(
        (latest, pause) => (latest && latest.startsAt > pause.startsAt ? latest : pause),
        null,
      );
    return {
      medicine,
      timeZone: person!.timeZone,
      schedules: current.map(revisionOf),
      stockTotal,
      stockMarks,
      latestPause: latestPause && {
        id: latestPause.id,
        startsAt: latestPause.startsAt,
        endsAt: latestPause.endsAt,
      },
      doses: recent.map(withLabel),
      rules: Object.fromEntries([...current, ...referenced].map(({ id, rule }) => [id, rule])),
      anchors,
    };
  }

  function changeMedicine(medicineId: string, change: Partial<MedicineRecord>) {
    medicines = medicines.map((medicine) =>
      medicine.id === medicineId ? { ...medicine, ...change } : medicine,
    );
  }

  function endOpenPauses(medicineId: string, at: string) {
    pauses = pauses.map((pause) =>
      pause.medicineId === medicineId &&
      pause.startsAt <= at &&
      (pause.endsAt === null || pause.endsAt > at)
        ? { ...pause, endsAt: at }
        : pause,
    );
  }

  function changeDose(
    dose: DoseRecord,
    from: readonly DoseRecord["status"][],
    change: Partial<StoredDose>,
  ) {
    doses = doses.map((stored) =>
      stored.id === dose.id && stored.version === dose.version && from.includes(stored.status)
        ? { ...stored, ...change, version: dose.version + 1 }
        : stored,
    );
  }

  function recordDoseMovement(doseId: string, id: string, quantity: number, version: number) {
    const dose = doses.find(
      (stored) => stored.id === doseId && stored.status === "taken" && stored.version === version,
    );
    if (!dose || movements.some((movement) => movement.id === id || movement.doseId === doseId)) {
      return;
    }
    movements = [
      ...movements,
      {
        id,
        medicineId: dose.medicineId,
        kind: "dose",
        quantity,
        priceCents: null,
        currency: null,
        doseId,
      },
    ];
  }

  function removeDoseMovement(doseId: string) {
    movements = movements.filter((movement) => movement.doseId !== doseId);
  }

  const medicineStore: MedicineStore = {
    selfPerson: async () => person,
    peopleToPlan: async () => [],
    async setNextPlans() {},
    async insertSelfPerson(self) {
      person ??= self;
    },
    medicines: async (_accountId, since) => medicines.map((medicine) => stateOf(medicine, since)),
    async medicine(_accountId, medicineId, since) {
      const medicine = medicines.find(({ id }) => id === medicineId);
      return medicine && stateOf(medicine, since);
    },
    medicineAccount: async (medicineId) =>
      medicines.some(({ id }) => id === medicineId) ? localAccountId : undefined,
    seriesMedicines: async (seriesIds) =>
      new Map(
        schedules
          .filter(({ seriesId }) => seriesIds.includes(seriesId))
          .map(({ seriesId, medicineId }) => [seriesId, medicineId]),
      ),
    movementMedicine: async (movementId) =>
      movements.find(({ id }) => id === movementId)?.medicineId,
    countMedicines: async () => medicines.length,
    async insertMedicine(medicine, revisions, firstStock) {
      medicines = [...medicines, medicine];
      schedules = [
        ...schedules,
        ...revisions.map((revision) => ({ ...revision, medicineId: medicine.id })),
      ];
      if (firstStock) {
        const { occurredAt: _occurredAt, ...movement } = firstStock;
        movements = [...movements, { ...movement, medicineId: medicine.id, doseId: null }];
      }
    },
    async updateMedicine({ createdAt: _createdAt, ...medicine }, changes, at) {
      changeMedicine(medicine.id, medicine);
      schedules = [
        ...schedules.map((revision) => {
          if (revision.medicineId !== medicine.id) return revision;
          const relabeled = changes.relabeled.find(({ id }) => id === revision.id);
          return {
            ...revision,
            ...(relabeled ? { label: relabeled.label } : {}),
            ...(changes.ended.includes(revision.id) ? { effectiveUntil: at } : {}),
          };
        }),
        ...changes.started.map((revision) => ({ ...revision, medicineId: medicine.id })),
      ];
    },
    async savePause(medicineId, pause, updatedAt) {
      const saved = pauses.some(({ id }) => id === pause.id);
      pauses = saved
        ? pauses.map((stored) =>
            stored.id === pause.id ? { ...stored, endsAt: pause.endsAt } : stored,
          )
        : [...pauses, { ...pause, medicineId }];
      changeMedicine(medicineId, { status: "paused", updatedAt });
    },
    async changeStatus(medicineId, status, updatedAt, endPauseAt) {
      changeMedicine(medicineId, { status, updatedAt });
      if (endPauseAt !== null) endOpenPauses(medicineId, endPauseAt);
    },
    async archive(medicineId, span, updatedAt) {
      endOpenPauses(medicineId, updatedAt);
      pauses = [...pauses, { ...span, medicineId }];
      changeMedicine(medicineId, { status: "archived", updatedAt });
    },
    async setCourseEnd(medicineId, end, updatedAt) {
      changeMedicine(medicineId, { ...end, updatedAt });
    },
    async insertMovement(medicineId, { occurredAt: _occurredAt, ...movement }, updatedAt) {
      movements = [...movements, { ...movement, medicineId, doseId: null }];
      changeMedicine(medicineId, { countsStock: true, updatedAt });
    },
    async deleteMedicine(medicineId) {
      const other = (row: { medicineId: string }) => row.medicineId !== medicineId;
      doses = doses.filter(other);
      movements = movements.filter(other);
      pauses = pauses.filter(other);
      schedules = schedules.filter(other);
      medicines = medicines.filter(({ id }) => id !== medicineId);
    },
    async deleteOwnedBy() {
      person = undefined;
      medicines = [];
      schedules = [];
      pauses = [];
      movements = [];
      doses = [];
    },
  };

  const doseStore: DoseStore = {
    async applyPlan(changes) {
      const removed = new Set(changes.flatMap(({ remove }) => remove));
      doses = doses.filter(({ id, status }) => !(removed.has(id) && status === "pending"));
      for (const { medicineId, insert } of changes) {
        for (const planned of insert) {
          const slotTaken = doses.some(
            ({ seriesId, localDue }) =>
              seriesId === planned.seriesId && localDue === planned.localDue,
          );
          if (slotTaken) continue;
          doses = [
            ...doses,
            {
              id: newId(),
              medicineId,
              scheduleId: planned.scheduleId,
              seriesId: planned.seriesId,
              localDue: planned.localDue,
              dueAt: planned.dueAt,
              amount: planned.amount,
              status: "pending",
              takenAt: null,
              source: "schedule",
              missedAfter: planned.missedAfter,
              snoozedUntil: null,
              version: 1,
            },
          ];
        }
      }
    },
    dosesById: async (_accountId, ids) =>
      doses
        .filter(({ id }) => ids.includes(id))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map(withLabel),
    doseAccount: async (doseId) =>
      doses.some(({ id }) => id === doseId) ? localAccountId : undefined,
    async resolve(writes) {
      for (const write of writes) {
        const { dose } = write;
        switch (write.kind) {
          case "take":
            changeDose(dose, ["pending", "missed"], {
              status: "taken",
              takenAt: write.takenAt,
              snoozedUntil: null,
            });
            recordDoseMovement(dose.id, write.movementId, write.quantity, dose.version + 1);
            break;
          case "skip":
            changeDose(dose, ["pending", "missed"], { status: "skipped", snoozedUntil: null });
            break;
          case "undo":
            changeDose(dose, ["taken", "skipped"], { status: "pending", takenAt: null });
            if (doses.some(({ id, status }) => id === dose.id && status === "pending")) {
              removeDoseMovement(dose.id);
            }
            break;
          case "remove": {
            const current = ({ id, version }: StoredDose) =>
              id === dose.id && version === dose.version;
            if (doses.some(current)) removeDoseMovement(dose.id);
            doses = doses.filter((stored) => !current(stored));
            break;
          }
        }
      }
    },
    async insertAsNeeded({ label: _label, ...dose }, movementId, quantity) {
      if (!doses.some(({ id }) => id === dose.id)) doses = [...doses, dose];
      recordDoseMovement(dose.id, movementId, quantity, 1);
    },
    async recordMissed(now) {
      doses = doses.map((dose) =>
        isMissedBy(withLabel(dose), now) ? { ...dose, status: "missed" } : dose,
      );
    },
  };

  return { medicineStore, doseStore };
}

export function createLocalCapshugClient(options: LocalCapshugClientOptions) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId();
  const controls = localControls<Operation>();
  const account = localAccount(
    options,
    { ...capshugAccount, origin: "http://capshug.local" },
    controls.runNext,
  );
  const { medicineStore, doseStore } = inMemoryDatabase(newId);
  const context = createDosesContext({
    store: medicineStore,
    doses: doseStore,
    rules: {
      limits: { medicinesPerAccount: limits.medicinesPerAccount },
      unitFits,
      unitForForm,
      newMedicineDefaults,
      doseWindows,
      doseTiming,
    },
    accountId: localAccountId,
    now,
    newId,
  });

  async function begin(operation: Operation) {
    await controls.runNext(operation);
    account.requireAccount();
  }

  return {
    newId,
    ...account.methods,
    async deleteAccount() {
      await account.methods.deleteAccount();
      await medicineStore.deleteOwnedBy(localAccountId);
    },
    lastEmail: account.lastEmail,
    openLink: account.openLink,
    requireAccount: () => account.requireAccount(),
    holdNext: controls.holdNext,
    failNext: controls.failNext,
    async listMedicines(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listMedicines");
      stopIfAborted(signal);
      return checked(medicinesSchema, await refusing(() => listMedicines(context)));
    },
    async createMedicine(input: CreateMedicine) {
      await begin("createMedicine");
      const parsed = parse(createMedicineSchema, input);
      const timeZone = options.timeZone?.() ?? "UTC";
      if (!timeZoneSchema.safeParse(timeZone).success) fail(400, "invalid_input");
      return checked(
        medicineSchema,
        await refusing(() => createMedicine(context, parsed, timeZone)),
      );
    },
    async updateMedicine(medicineId: string, input: UpdateMedicine) {
      await begin("updateMedicine");
      const changes = parse(updateMedicineSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => updateMedicine(context, medicineId, changes)),
      );
    },
    async deleteMedicine(medicineId: string) {
      await begin("deleteMedicine");
      await refusing(() => deleteMedicine(context, medicineId));
    },
    async pauseMedicine(medicineId: string, input: PauseMedicine) {
      await begin("pauseMedicine");
      const { until } = parse(pauseMedicineSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => pauseMedicine(context, medicineId, until)),
      );
    },
    async resumeMedicine(medicineId: string) {
      await begin("resumeMedicine");
      return checked(medicineSchema, await refusing(() => resumeMedicine(context, medicineId)));
    },
    async archiveMedicine(medicineId: string) {
      await begin("archiveMedicine");
      return checked(medicineSchema, await refusing(() => archiveMedicine(context, medicineId)));
    },
    async restoreMedicine(medicineId: string) {
      await begin("restoreMedicine");
      return checked(medicineSchema, await refusing(() => restoreMedicine(context, medicineId)));
    },
    async setCourseEnd(medicineId: string, input: CourseEnd) {
      await begin("setCourseEnd");
      const end = parse(courseEndSchema, input);
      return checked(medicineSchema, await refusing(() => setCourseEnd(context, medicineId, end)));
    },
    async recordStock(medicineId: string, input: StockMovementInput) {
      await begin("recordStock");
      const movement = parse(stockMovementInputSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => recordStock(context, medicineId, movement)),
      );
    },
    async day(date: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("day");
      const query = parse(todayQuerySchema, { date });
      return checked(todaySchema, await refusing(() => readToday(context, query.date)));
    },
    async takeDoses(input: TakeDoses) {
      await begin("takeDoses");
      const { doses, takenAt } = parse(takeDosesSchema, input);
      return checked(doseChangesSchema, await refusing(() => takeDoses(context, doses, takenAt)));
    },
    async skipDoses(input: DoseVersions) {
      await begin("skipDoses");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => skipDoses(context, doses)));
    },
    async undoDoses(input: DoseVersions) {
      await begin("undoDoses");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => undoDoses(context, doses)));
    },
    async takeAsNeeded(medicineId: string, input: TakeAsNeeded) {
      await begin("takeAsNeeded");
      const dose = parse(takeAsNeededSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(() => takeAsNeeded(context, medicineId, dose)),
      );
    },
  } satisfies CapshugClient & {
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
    requireAccount(): unknown;
    lastEmail: typeof account.lastEmail;
    openLink: (link: string) => Promise<void>;
  };
}

export type LocalCapshugClient = ReturnType<typeof createLocalCapshugClient>;
