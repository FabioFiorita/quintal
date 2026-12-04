import {
  courseEndSchema,
  createMedicineSchema,
  doseVersionsSchema,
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
  unitForForm,
  updateMedicineSchema,
  type ApiErrorCode,
  type CourseEnd,
  type CreateMedicine,
  type DoseVersions,
  type Medicine,
  type PauseMedicine,
  type Schedule,
  type StockMovementInput,
  type TakeAsNeeded,
  type TakeDoses,
  type UpdateMedicine,
} from "@capshug/contracts";
import { checkedOutput, localControls, stopIfAborted } from "@quintal/api/client/local";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import type { z } from "zod";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError, CapshugContractError } from "../../../errors.ts";
import { capshugAccount } from "../../account/setup.ts";
import { localNextDoseAt } from "./local-next-dose.ts";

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
type ScheduleInput = z.output<typeof createMedicineSchema>["schedules"][number];
type Rule = Schedule extends infer Each
  ? Each extends Schedule
    ? Omit<Each, "id" | "label" | "effectiveFrom">
    : never
  : never;

interface Revision {
  readonly seriesId: string;
  readonly rule: Rule;
  readonly label: string | null;
  readonly effectiveFrom: string;
}

interface Pause {
  readonly startsAt: string;
  readonly endsAt: string | null;
}

interface StoredMedicine {
  readonly medicine: Omit<
    Medicine,
    | "pause"
    | "stock"
    | "packSize"
    | "lastPrice"
    | "finished"
    | "nextDoseAt"
    | "schedules"
    | "personId"
  >;
  readonly countsStock: boolean;
  readonly schedules: readonly Revision[];
  readonly pause: Pause | null;
  readonly movements: readonly StoredMovement[];
}

interface StoredMovement {
  readonly id: string;
  readonly kind: "refill" | "adjust";
  readonly quantity: number;
  readonly priceCents: number | null;
  readonly currency: string | null;
}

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

function ruleOf(input: ScheduleInput): Rule {
  switch (input.kind) {
    case "times":
      return {
        kind: "times",
        startsOn: input.startsOn,
        times: [...input.times].sort((a, b) => a.time.localeCompare(b.time)),
        every: input.every,
        unit: input.unit,
        weekdays: input.weekdays ? [...new Set(input.weekdays)].sort((a, b) => a - b) : null,
        cycle: input.cycle ?? null,
      };
    case "interval":
    case "after_last":
      return {
        kind: input.kind,
        startsOn: input.startsOn,
        everyHours: input.everyHours,
        first: input.first,
      };
    case "as_needed":
      return { kind: "as_needed", startsOn: input.startsOn };
  }
}

function revised(current: readonly Revision[], wanted: readonly ScheduleInput[], at: string) {
  return wanted.map((input): Revision => {
    const rule = ruleOf(input);
    const label = input.label ?? null;
    const revision = current.find(({ seriesId }) => seriesId === input.id);
    if (revision && JSON.stringify(revision.rule) === JSON.stringify(rule)) {
      return { ...revision, label };
    }
    return { seriesId: input.id, rule, label, effectiveFrom: at };
  });
}

function localDateOf(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(Date.parse(instant));
}

function pauseInForce(pause: Pause | null, now: string) {
  if (!pause || pause.startsAt > now) return null;
  return pause.endsAt === null || pause.endsAt > now ? pause : null;
}

function laterGroup(medicine: Medicine) {
  if (medicine.status === "archived") return 4;
  if (medicine.nextDoseAt !== null) return 0;
  if (medicine.finished) return 3;
  if (medicine.status === "paused") return 2;
  return 1;
}

function inListOrder(medicines: Medicine[]) {
  return [...medicines].sort(
    (a, b) =>
      laterGroup(a) - laterGroup(b) ||
      (a.nextDoseAt ?? "").localeCompare(b.nextDoseAt ?? "") ||
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) ||
      a.id.localeCompare(b.id),
  );
}

const noDosePlanning = "The in-memory Capshug client doesn't plan or record doses yet.";

export function createLocalCapshugClient(options: LocalCapshugClientOptions) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId();
  const controls = localControls<Operation>();
  const account = localAccount(
    options,
    { ...capshugAccount, origin: "http://capshug.local" },
    controls.runNext,
  );
  let person: { id: string; timeZone: string } | undefined;
  let medicines: StoredMedicine[] = [];

  async function begin(operation: Operation) {
    await controls.runNext(operation);
    account.requireAccount();
  }

  function stockOf(stored: StoredMedicine) {
    if (!stored.countsStock) return null;
    const total = stored.movements.reduce((sum, { quantity }) => sum + quantity, 0);
    return Math.round(total * 1000) / 1000;
  }

  function packSizeOf(stored: StoredMedicine) {
    const stock = stockOf(stored);
    if (stock === null) return null;
    let total = 0;
    const totals = stored.movements.map(({ kind, quantity }) => ({
      kind,
      after: (total += quantity),
    }));
    const latestRefill = totals.findLastIndex(({ kind }) => kind === "refill");
    const sinceRefill = totals.slice(Math.max(latestRefill, 0)).map(({ after }) => after);
    return Math.round(Math.max(stock, ...sinceRefill) * 1000) / 1000;
  }

  function lastPriceOf(stored: StoredMedicine) {
    for (const { priceCents, currency } of stored.movements.toReversed()) {
      if (priceCents !== null && currency !== null) return { priceCents, currency };
    }
    return null;
  }

  function isFinished(stored: StoredMedicine, at: string) {
    const { courseEndsAt, courseEndsAtStock } = stored.medicine;
    if (courseEndsAt !== null && courseEndsAt <= at) return true;
    const stock = stockOf(stored);
    return courseEndsAtStock !== null && stock !== null && stock <= courseEndsAtStock;
  }

  function nextDoseAt(stored: StoredMedicine, pause: Pause | null, at: string) {
    if (stored.medicine.status === "archived" || isFinished(stored, at) || !person) return null;
    if (pause && pause.endsAt === null) return null;
    return localNextDoseAt(
      stored.schedules,
      person.timeZone,
      pause?.endsAt ?? at,
      stored.medicine.courseEndsAt,
    );
  }

  function view(stored: StoredMedicine): Medicine {
    const at = now();
    const { medicine } = stored;
    const pause = medicine.status === "archived" ? null : pauseInForce(stored.pause, at);
    return {
      ...medicine,
      personId: person!.id,
      status: medicine.status === "paused" && !pause ? "active" : medicine.status,
      pause,
      stock: stockOf(stored),
      packSize: packSizeOf(stored),
      lastPrice: lastPriceOf(stored),
      finished: isFinished(stored, at),
      nextDoseAt: nextDoseAt(stored, pause, at),
      schedules: stored.schedules.map(
        ({ seriesId, rule, label, effectiveFrom }) =>
          ({ ...rule, id: seriesId, label, effectiveFrom }) as Schedule,
      ),
    };
  }

  function find(medicineId: string) {
    return (
      medicines.find(({ medicine }) => medicine.id === medicineId) ??
      fail(404, "medicine_not_found")
    );
  }

  function save(next: StoredMedicine) {
    medicines = medicines.map((stored) =>
      stored.medicine.id === next.medicine.id ? next : stored,
    );
    return checked(medicineSchema, view(next));
  }

  function refuseSeriesOfOthers(medicineId: string, schedules: readonly ScheduleInput[]) {
    const ids = new Set(schedules.map(({ id }) => id));
    const taken = medicines.some(
      ({ medicine, schedules: own }) =>
        medicine.id !== medicineId && own.some(({ seriesId }) => ids.has(seriesId)),
    );
    if (taken) fail(409, "id_taken");
  }

  function refuseSchedulesAfterEnd(
    schedules: readonly { startsOn: string }[],
    courseEndsAt: string | null,
  ) {
    if (courseEndsAt === null || !person) return;
    const lastDay = localDateOf(courseEndsAt, person.timeZone);
    if (schedules.some(({ startsOn }) => startsOn > lastDay)) {
      fail(400, "schedule_starts_after_course_end");
    }
  }

  function movementOwner(movementId: string) {
    return medicines.find(({ movements }) => movements.some(({ id }) => id === movementId));
  }

  function createMedicine(input: CreateMedicine, timeZone: string) {
    const parsed = parse(createMedicineSchema, input);
    const existing = medicines.find(({ medicine }) => medicine.id === parsed.id);
    if (existing) return checked(medicineSchema, view(existing));
    refuseSeriesOfOthers(parsed.id, parsed.schedules);
    if (!person) {
      if (!timeZoneSchema.safeParse(timeZone).success) fail(400, "invalid_input");
      person = { id: newId(), timeZone };
    }
    if (medicines.length >= limits.medicinesPerAccount) fail(409, "medicine_limit_reached");
    const stock = parsed.stock ?? null;
    const courseEndsAt = parsed.courseEndsAt ?? null;
    const courseEndsAtStock = parsed.courseEndsAtStock ?? null;
    if (courseEndsAtStock !== null && stock === null) fail(400, "course_end_needs_stock");
    refuseSchedulesAfterEnd(parsed.schedules, courseEndsAt);
    const at = now();
    const stored: StoredMedicine = {
      medicine: {
        id: parsed.id,
        name: parsed.name,
        activeIngredient: parsed.activeIngredient ?? null,
        strength: parsed.strength ?? null,
        form: parsed.form,
        unit: unitForForm[parsed.form],
        color: parsed.color ?? newMedicineDefaults.color,
        notes: parsed.notes ?? "",
        status: "active",
        alert: parsed.alert ?? newMedicineDefaults.alert,
        lowStockDays: parsed.lowStockDays ?? newMedicineDefaults.lowStockDays,
        courseEndsAt,
        courseEndsAtStock,
        catalogCode: parsed.catalogCode ?? null,
        createdVia: parsed.createdVia ?? newMedicineDefaults.createdVia,
        version: 1,
        createdAt: at,
        updatedAt: at,
      },
      countsStock: stock !== null,
      schedules: revised([], parsed.schedules, at),
      pause: null,
      movements:
        stock !== null && stock > 0
          ? [{ id: newId(), kind: "adjust", quantity: stock, priceCents: null, currency: null }]
          : [],
    };
    medicines = [...medicines, stored];
    return checked(medicineSchema, view(stored));
  }

  function changed(stored: StoredMedicine, medicine: Partial<StoredMedicine["medicine"]>) {
    return { ...stored, medicine: { ...stored.medicine, ...medicine, updatedAt: now() } };
  }

  async function noDoses(operation: Operation): Promise<never> {
    await begin(operation);
    throw new CapshugContractError(501, new Error(noDosePlanning));
  }

  return {
    newId,
    ...account.methods,
    async deleteAccount() {
      await account.methods.deleteAccount();
      person = undefined;
      medicines = [];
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
      return checked(medicinesSchema, inListOrder(medicines.map(view)));
    },
    async createMedicine(input: CreateMedicine) {
      await begin("createMedicine");
      return createMedicine(input, options.timeZone?.() ?? "UTC");
    },
    async updateMedicine(medicineId: string, input: UpdateMedicine) {
      await begin("updateMedicine");
      const stored = find(medicineId);
      const changes = parse(updateMedicineSchema, input);
      if (changes.version !== stored.medicine.version) fail(409, "medicine_changed");
      if (changes.schedules) {
        refuseSeriesOfOthers(medicineId, changes.schedules);
        refuseSchedulesAfterEnd(changes.schedules, stored.medicine.courseEndsAt);
      }
      const { version: _version, schedules, form, ...fields } = changes;
      const defined = Object.fromEntries(
        Object.entries(fields).filter(([, value]) => value !== undefined),
      );
      const next = changed(stored, {
        ...defined,
        ...(form ? { form, unit: unitForForm[form] } : {}),
        version: stored.medicine.version + 1,
      });
      return save({
        ...next,
        schedules: schedules ? revised(stored.schedules, schedules, now()) : stored.schedules,
      });
    },
    async deleteMedicine(medicineId: string) {
      await begin("deleteMedicine");
      find(medicineId);
      medicines = medicines.filter(({ medicine }) => medicine.id !== medicineId);
    },
    async pauseMedicine(medicineId: string, input: PauseMedicine) {
      await begin("pauseMedicine");
      const stored = find(medicineId);
      const { until } = parse(pauseMedicineSchema, input);
      if (stored.medicine.status === "archived") fail(409, "medicine_archived");
      const at = now();
      if (until !== null && until <= at) fail(400, "pause_end_passed");
      const current = pauseInForce(stored.pause, at);
      const pause = { startsAt: current?.startsAt ?? at, endsAt: until };
      return save({ ...changed(stored, { status: "paused" }), pause });
    },
    async resumeMedicine(medicineId: string) {
      await begin("resumeMedicine");
      const stored = find(medicineId);
      if (stored.medicine.status === "archived") fail(409, "medicine_archived");
      const at = now();
      const pause = pauseInForce(stored.pause, at)
        ? { ...stored.pause!, endsAt: at }
        : stored.pause;
      return save({ ...changed(stored, { status: "active" }), pause });
    },
    async archiveMedicine(medicineId: string) {
      await begin("archiveMedicine");
      const stored = find(medicineId);
      if (stored.medicine.status === "archived") return checked(medicineSchema, view(stored));
      return save({
        ...changed(stored, { status: "archived" }),
        pause: { startsAt: now(), endsAt: null },
      });
    },
    async restoreMedicine(medicineId: string) {
      await begin("restoreMedicine");
      const stored = find(medicineId);
      if (stored.medicine.status !== "archived") return checked(medicineSchema, view(stored));
      return save({
        ...changed(stored, { status: "active" }),
        pause: stored.pause && { ...stored.pause, endsAt: now() },
      });
    },
    async setCourseEnd(medicineId: string, input: CourseEnd) {
      await begin("setCourseEnd");
      const stored = find(medicineId);
      const end = parse(courseEndSchema, input);
      if (end.courseEndsAtStock !== null && !stored.countsStock) {
        fail(400, "course_end_needs_stock");
      }
      refuseSchedulesAfterEnd(
        stored.schedules.map(({ rule }) => rule),
        end.courseEndsAt,
      );
      return save(changed(stored, end));
    },
    async recordStock(medicineId: string, input: StockMovementInput) {
      await begin("recordStock");
      const stored = find(medicineId);
      const movement = parse(stockMovementInputSchema, input);
      const owner = movementOwner(movement.id);
      if (owner?.medicine.id === medicineId) return checked(medicineSchema, view(stored));
      if (owner) fail(409, "id_taken");
      const recorded: StoredMovement =
        movement.kind === "refill"
          ? {
              id: movement.id,
              kind: "refill",
              quantity: movement.quantity,
              priceCents: movement.priceCents ?? null,
              currency: movement.currency ?? null,
            }
          : {
              id: movement.id,
              kind: "adjust",
              quantity: movement.count - (stockOf(stored) ?? 0),
              priceCents: null,
              currency: null,
            };
      return save({
        ...changed(stored, {}),
        countsStock: true,
        movements: [...stored.movements, recorded],
      });
    },
    async day(date: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("day");
      const query = parse(todayQuerySchema, { date });
      return checked(todaySchema, {
        date: query.date,
        timeZone: person?.timeZone ?? null,
        groups: [],
        missed: [],
        done: [],
        left: 0,
      });
    },
    async takeDoses(input: TakeDoses) {
      parse(takeDosesSchema, input);
      return noDoses("takeDoses");
    },
    async skipDoses(input: DoseVersions) {
      parse(doseVersionsSchema, input);
      return noDoses("skipDoses");
    },
    async undoDoses(input: DoseVersions) {
      parse(doseVersionsSchema, input);
      return noDoses("undoDoses");
    },
    async takeAsNeeded(medicineId: string, input: TakeAsNeeded) {
      parse(takeAsNeededSchema, input);
      find(medicineId);
      return noDoses("takeAsNeeded");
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
