import {
  catalogMedicinesSchema,
  catalogSearchSchema,
  achievementsSchema,
  alarmCoverageSchema,
  remindersStopAt,
  badgeTargets,
  courseEndSchema,
  createMedicineSchema,
  doseChangesSchema,
  deleteReopens,
  isRunningLow,
  runsOut,
  doseTiming,
  doseVerb,
  doseVersionsSchema,
  doseWindows,
  inListOrder,
  draftMedicinesSchema,
  draftsFromReading,
  editDoseSchema,
  editRefillSchema,
  historyQuerySchema,
  historySchema,
  legacyImportPayloadSchema,
  legacyImportResultSchema,
  legacyImportStatusSchema,
  limits,
  medicineActivitySchema,
  medicineSchema,
  medicineDraftsSchema,
  medicineInfoSchema,
  medicineReadingSchema,
  medicinesSchema,
  newMedicineDefaults,
  normalizeLegacyImport,
  pauseMedicineSchema,
  reportPdfQuerySchema,
  reportQuerySchema,
  reportSchema,
  rhythmSchema,
  rhythmChapterSchema,
  rhythmProfileSchema,
  rhythmMonthSchema,
  writeChapterSchema,
  chapterSentences,
  chapterWritingSchema,
  type ChapterFact,
  type ChapterMilestone,
  type WriteChapter,
  registerDeviceSchema,
  reminderPreferencesSchema,
  deviceSchema,
  devicesSchema,
  scheduleErrorCodes,
  snoozeDosesSchema,
  stockMovementInputSchema,
  takeAsNeededSchema,
  takeDosesSchema,
  timeZoneSchema,
  todayQuerySchema,
  updateReminderPreferencesSchema,
  todaySchema,
  widgetSnapshotSchema,
  unitFits,
  unitForForm,
  updateMedicineSchema,
  type ApiErrorCode,
  type AlarmCoverage,
  type Badge,
  type CourseEnd,
  type CreateMedicine,
  type DoseVersions,
  type DraftMedicines,
  type EditDose,
  type EditRefill,
  type LegacyImportPayload,
  type PauseMedicine,
  type RegisterDevice,
  type ReportPdfQuery,
  type ReportQuery,
  type SnoozeDoses,
  type StockMovementInput,
  type TakeAsNeeded,
  type TakeDoses,
  type UpdateMedicine,
  type UpdateReminderPreferences,
  personTimeZoneSchema,
  type PersonTimeZone,
} from "@capshug/contracts";
import {
  archiveMedicine,
  awardAchievements,
  catalogSample,
  createDosesContext,
  followTimeZone,
  createLocalCatalog,
  createMedicine,
  deleteDoses,
  deleteMedicine,
  deleteRefill,
  editDose,
  editRefill,
  importLegacy,
  isMissedBy,
  legacyImportReceipt,
  listDevices,
  listMedicines,
  matchCatalog,
  MedicinesError,
  pauseMedicine,
  readAchievements,
  readHistory,
  readMedicineActivity,
  readMedicineInfo,
  suggestCatalogMedicines,
  readReport,
  readReportPdf,
  readMonth,
  readProfile,
  readRhythm,
  summarizeMonth,
  unlockChapters,
  writeChapter,
  writeMonth,
  type MonthSummary,
  readToday,
  readUpcoming,
  readWidgetMedicines,
  recordStock,
  localDateOf,
  registerDevice,
  reminderPreferences,
  removeDevice,
  reportAlarms,
  restoreMedicine,
  resumeMedicine,
  setCourseEnd,
  skipDoses,
  snoozeDoses,
  statusFor,
  takeAsNeeded,
  takeDoses,
  undoDoses,
  updateMedicine,
  updateReminderPreferences,
  type AchievementStore,
  type CatalogEntry,
  type DoseChanges,
  type DoseRecord,
  type DoseStore,
  type DeviceStore,
  type EarnedBadge,
  type ImportStore,
  type LegacyImportReceipt,
  type MedicineRecord,
  type MedicineState,
  type MedicineStore,
  type Pause,
  type Person,
  type PreferenceStore,
  type ReminderDevice,
  type RhythmLanguage,
  type RhythmStore,
  type ScheduleRevision,
  type StockMark,
} from "@capshug/server/domain";
import { translator } from "@capshug/i18n";
import { checkedOutput, localControls, stopIfAborted } from "@quintal/api/client/local";
import { localAccount, type LocalAccountOptions } from "@quintal/auth/client/local";
import {
  localSubscription,
  type LocalSubscriptionOptions,
} from "@quintal/subscriptions/client/local";
import type { z } from "zod";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError, CapshugContractError } from "../../../errors.ts";
import { capshugAccount } from "../../account/setup.ts";

export interface DraftModelControls {
  answer(...readings: unknown[]): void;
  limitTo(monthlyLimit: number): void;
  breakDown(broken: boolean): void;
}

export interface ChapterModelControls {
  answer(...writings: unknown[]): void;
  breakDown(broken: boolean): void;
}

export interface CapshugClientSources {
  now(): string;
  newId(): string;
  timeZone(): string;
}

export interface LocalCapshugClientOptions
  extends
    Partial<Omit<CapshugClientSources, "newId">>,
    Pick<CapshugClientSources, "newId">,
    LocalAccountOptions,
    LocalSubscriptionOptions {
  readonly catalog?: readonly CatalogEntry[];
  readonly language?: () => string;
}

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
  readonly occurredAt: string;
  readonly createdAt?: string;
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
  let preferences = { lowStockAlerts: true, progressNotifications: true };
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
    let stockAtImport: number | null = null;
    const stockMarks: StockMark[] = [];
    for (const movement of movements.filter(({ medicineId }) => medicineId === medicine.id)) {
      stockTotal += movement.quantity;
      const imported =
        movement.createdAt !== undefined && movement.createdAt === receipt?.importedAt;
      if (imported) stockAtImport = (stockAtImport ?? 0) + movement.quantity;
      if (movement.kind !== "dose") {
        const { kind, priceCents, currency } = movement;
        stockMarks.push({ kind, totalAfter: stockTotal, imported, priceCents, currency });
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
      stockAtImport,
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
    if (
      !dose?.takenAt ||
      movements.some((movement) => movement.id === id || movement.doseId === doseId)
    ) {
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
        occurredAt: dose.takenAt,
      },
    ];
  }

  function isRefill(refillId: string) {
    return (movement: StoredMovement) => movement.id === refillId && movement.kind === "refill";
  }

  function refillOf({
    id,
    medicineId,
    quantity,
    priceCents,
    currency,
    occurredAt,
  }: StoredMovement) {
    return { id, medicineId, quantity, priceCents, currency, occurredAt };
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
    async moveTimeZone(move) {
      if (person?.id !== move.personId) return;
      person = { ...person, timeZone: move.timeZone };
      doses = doses.map((dose) => {
        const moved = move.doses.find(
          ({ id, version }) => id === dose.id && version === dose.version,
        );
        if (!moved || dose.status !== "pending") return dose;
        const { dueAt, localDue, missedAfter } = moved;
        return { ...dose, dueAt, localDue, missedAfter, version: dose.version + 1 };
      });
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
        movements = [...movements, { ...firstStock, medicineId: medicine.id, doseId: null }];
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
    async insertMovement(medicineId, movement, updatedAt) {
      movements = [...movements, { ...movement, medicineId, doseId: null }];
      changeMedicine(medicineId, { countsStock: true, updatedAt });
    },
    refills: async (_accountId, from, until) =>
      movements
        .filter(
          ({ kind, occurredAt }) => kind === "refill" && occurredAt >= from && occurredAt < until,
        )
        .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
        .map(refillOf),
    async refill(_accountId, refillId) {
      const found = movements.find(isRefill(refillId));
      return found && refillOf(found);
    },
    recentRefills: async (medicineId, limit) =>
      movements
        .filter((movement) => movement.kind === "refill" && movement.medicineId === medicineId)
        .toReversed()
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .slice(0, limit)
        .map(refillOf),
    async updateRefill(refill, correction) {
      movements = movements.map((movement) =>
        isRefill(refill.id)(movement) ? { ...movement, ...refill } : movement,
      );
      if (correction)
        movements = [...movements, { ...correction, medicineId: refill.medicineId, doseId: null }];
    },
    async deleteRefill(refill, correction) {
      movements = movements.filter((movement) => !isRefill(refill.id)(movement));
      if (correction)
        movements = [...movements, { ...correction, medicineId: refill.medicineId, doseId: null }];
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
      preferences = { lowStockAlerts: true, progressNotifications: true };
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
    async moveToday(medicineId, { move, insert, remove }, now) {
      const removed = new Set(remove);
      const open = (status: string) => status === "pending" || status === "missed";
      doses = doses.filter(({ id, status }) => !(removed.has(id) && open(status)));
      doses = doses.map((dose) => {
        const moved = move.find((entry) => entry.dose.id === dose.id);
        if (!moved || dose.version !== moved.dose.version || !open(dose.status)) return dose;
        const { to } = moved;
        return {
          ...dose,
          scheduleId: to.scheduleId,
          localDue: to.localDue,
          dueAt: to.dueAt,
          amount: to.amount,
          missedAfter: to.missedAfter,
          status: "pending",
          snoozedUntil: to.dueAt === dose.dueAt ? dose.snoozedUntil : null,
          version: dose.version + 1,
        };
      });
      await doseStore.applyPlan([{ medicineId, insert, remove: [] }], now);
    },
    seriesStarted: async (seriesIds) =>
      Object.fromEntries(
        seriesIds.map((seriesId) => [
          seriesId,
          schedules
            .filter((revision) => revision.seriesId === seriesId)
            .map(({ effectiveFrom }) => effectiveFrom)
            .sort()[0]!,
        ]),
      ),
    dosesById: async (_accountId, ids) =>
      doses
        .filter(({ id }) => ids.includes(id))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map(withLabel),
    dosesDue: async (_accountId, from, until) =>
      doses
        .filter(({ dueAt }) => dueAt >= from && dueAt < until)
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map(withLabel),
    recentDoses: async (medicineId, now, limit) =>
      doses
        .filter((dose) => dose.medicineId === medicineId)
        .map(withLabel)
        .filter((dose) => dose.status !== "pending" || isMissedBy(dose, now))
        .toReversed()
        .sort((a, b) => b.dueAt.localeCompare(a.dueAt))
        .slice(0, limit),
    movementOf: async (doseId) =>
      movements.find((movement) => movement.doseId === doseId)?.quantity,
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
          case "snooze":
            doses = doses.map((stored) =>
              stored.id === dose.id &&
              stored.version === dose.version &&
              (stored.status === "pending" || stored.status === "missed")
                ? { ...stored, snoozedUntil: write.until }
                : stored,
            );
            break;
          case "undo":
            changeDose(dose, ["taken", "skipped"], { status: "pending", takenAt: null });
            if (doses.some(({ id, status }) => id === dose.id && status === "pending")) {
              removeDoseMovement(dose.id);
            }
            break;
          case "edit": {
            const before = doses.find(({ id }) => id === dose.id);
            changeDose(dose, ["pending", "taken", "skipped", "missed"], {
              status: write.status,
              takenAt: write.takenAt,
              amount: write.amount,
              dueAt: write.dueAt,
              localDue: write.localDue,
              ...(write.status === "pending" ? {} : { snoozedUntil: null }),
            });
            const edited = doses.find(({ id }) => id === dose.id);
            if (edited === before || !edited) break;
            const { takenAt } = edited;
            if (takenAt === null) {
              removeDoseMovement(dose.id);
            } else if (movements.some((movement) => movement.doseId === dose.id)) {
              movements = movements.map((movement) =>
                movement.doseId === dose.id
                  ? { ...movement, quantity: write.quantity, occurredAt: takenAt }
                  : movement,
              );
            } else {
              recordDoseMovement(dose.id, write.movementId, write.quantity, dose.version + 1);
            }
            break;
          }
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

  let devices: ReminderDevice[] = [];
  let alarms: { deviceId: string; doseId: string }[] = [];

  const deviceStore: DeviceStore = {
    devices: async () => devices,
    async saveDevice(device) {
      const others = devices.filter(({ pushToken }) => pushToken !== device.pushToken);
      devices = others.some(({ id }) => id === device.id)
        ? others.map((stored) => (stored.id === device.id ? device : stored))
        : [...others.filter(({ id }) => id !== device.id), device];
    },
    async removeDevice(_accountId, deviceId) {
      devices = devices.filter(({ id }) => id !== deviceId);
      alarms = alarms.filter((alarm) => alarm.deviceId !== deviceId);
    },
    async coverAlarms(_accountId, deviceId, doseIds) {
      if (!devices.some(({ id }) => id === deviceId)) return false;
      const known = new Set(doses.map(({ id }) => id));
      alarms = [
        ...alarms.filter((alarm) => alarm.deviceId !== deviceId),
        ...doseIds.filter((doseId) => known.has(doseId)).map((doseId) => ({ deviceId, doseId })),
      ];
      return true;
    },
  };

  let earned: EarnedBadge<Badge>[] = [];

  const achievementStore: AchievementStore<Badge> = {
    takenDoses: async () =>
      doses.flatMap(({ source, dueAt, takenAt }) =>
        takenAt === null ? [] : [{ source, dueAt, takenAt }],
      ),
    earned: async () => earned,
    async award(_accountId, badges, earnedAt) {
      const known = new Set(earned.map(({ badge }) => badge));
      earned = [
        ...earned,
        ...badges.filter((badge) => !known.has(badge)).map((badge) => ({ badge, earnedAt })),
      ];
    },
  };

  let receipt: LegacyImportReceipt | undefined;

  const importStore: ImportStore<Badge> = {
    receipt: async () => receipt,
    async saveImport(_accountId, imported, importedMedicines, badges) {
      if (receipt) return "already_imported";
      receipt = imported;
      for (const {
        medicine,
        schedules: revisions,
        pause,
        doses: records,
        movements: moved,
      } of importedMedicines) {
        medicines = [...medicines, medicine];
        schedules = [
          ...schedules,
          ...revisions.map((revision) => ({ ...revision, medicineId: medicine.id })),
        ];
        if (pause) pauses = [...pauses, { ...pause, medicineId: medicine.id }];
        doses = [...doses, ...records];
        movements = [
          ...movements,
          ...moved.map((movement) => ({
            ...movement,
            medicineId: medicine.id,
            createdAt: imported.importedAt,
          })),
        ];
      }
      const known = new Set(earned.map(({ badge }) => badge));
      earned = [...earned, ...badges.filter(({ badge }) => !known.has(badge))];
      return "saved";
    },
  };

  let chapters: Awaited<ReturnType<RhythmStore["chapters"]>> = [];
  let chapterSentencesKept: { milestone: number; language: RhythmLanguage; sentences: string[] }[] =
    [];

  let months: MonthSummary[] = [];
  let monthSentencesKept: { month: string; language: RhythmLanguage; sentences: string[] }[] = [];

  const rhythmStore: RhythmStore = {
    takenTimes: async () =>
      doses
        .flatMap(({ status, takenAt }) => (status === "taken" && takenAt ? [takenAt] : []))
        .sort(),
    chapters: async () => [...chapters].sort((a, b) => b.milestone - a.milestone),
    async unlock(_accountId, chapter) {
      if (chapters.some(({ milestone }) => milestone === chapter.milestone)) return false;
      chapters = [...chapters, chapter];
      return true;
    },
    sentences: async (_accountId, language) =>
      new Map(
        chapterSentencesKept
          .filter((kept) => kept.language === language)
          .map(({ milestone, sentences }) => [milestone, sentences]),
      ),
    async keepSentences(_accountId, { milestone, language, sentences }) {
      if (
        chapterSentencesKept.some(
          (kept) => kept.milestone === milestone && kept.language === language,
        )
      ) {
        return;
      }
      chapterSentencesKept = [...chapterSentencesKept, { milestone, language, sentences }];
    },
    month: async (_accountId, month) => months.find((kept) => kept.month === month),
    async keepMonth(_accountId, summary) {
      if (months.some(({ month }) => month === summary.month)) return false;
      months = [...months, summary];
      return true;
    },
    monthSentences: async (_accountId, month, language) =>
      monthSentencesKept.find((kept) => kept.month === month && kept.language === language)
        ?.sentences,
    async keepMonthSentences(_accountId, { month, language, sentences }) {
      if (monthSentencesKept.some((kept) => kept.month === month && kept.language === language)) {
        return;
      }
      monthSentencesKept = [...monthSentencesKept, { month, language, sentences }];
    },
  };

  const preferenceStore: PreferenceStore = {
    preferences: async () => (person ? preferences : undefined),
    async setPreferences(_accountId, changes) {
      if (person) preferences = { ...preferences, ...changes };
    },
  };

  return {
    medicineStore,
    doseStore,
    deviceStore,
    preferenceStore,
    achievementStore,
    importStore,
    rhythmStore,
    forgetAchievements: () => {
      earned = [];
      chapters = [];
      chapterSentencesKept = [];
      months = [];
      monthSentencesKept = [];
    },
    forgetImport: () => {
      receipt = undefined;
    },
    alarmsOf: (deviceId: string) =>
      alarms.filter((alarm) => alarm.deviceId === deviceId).map(({ doseId }) => doseId),
    forgetDevices: () => {
      devices = [];
      alarms = [];
    },
  };
}

function startOfNextMonth(now: string) {
  const today = new Date(now);
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1)).toISOString();
}

function localDraftModel(now: () => string) {
  const answers: unknown[] = [];
  const usedByMonth = new Map<string, number>();
  let monthlyLimit: number = limits.aiDraftsPerMonth;
  let broken = false;
  return {
    controls: {
      answer: (...readings: unknown[]) => {
        answers.push(...readings);
      },
      limitTo: (limit: number) => {
        monthlyLimit = limit;
      },
      breakDown: (isBroken: boolean) => {
        broken = isBroken;
      },
    },
    draft() {
      const at = now();
      const month = at.slice(0, 7);
      const used = usedByMonth.get(month) ?? 0;
      if (used >= monthlyLimit) {
        throw new CapshugApiError(429, {
          error: "ai_limit_reached",
          resetsAt: startOfNextMonth(at),
        });
      }
      if (broken || answers.length === 0) fail(503, "ai_failed");
      const reading = medicineReadingSchema.safeParse(answers.shift());
      if (!reading.success) fail(503, "ai_failed");
      usedByMonth.set(month, used + 1);
      return draftsFromReading(reading.data);
    },
  };
}

function localChapterModel() {
  const writings: unknown[] = [];
  let broken = false;
  return {
    controls: {
      answer: (...written: unknown[]) => {
        writings.push(...written);
      },
      breakDown: (isBroken: boolean) => {
        broken = isBroken;
      },
    } satisfies ChapterModelControls,
    write(facts: ChapterFact[]) {
      if (broken || writings.length === 0) fail(503, "ai_failed");
      const written = chapterWritingSchema.safeParse(writings.shift());
      const sentences = written.success ? chapterSentences(facts, written.data.sentences) : null;
      if (sentences === null) fail(503, "ai_failed");
      return sentences;
    },
  };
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
  const createdAt = now();
  let planEndedAt: string | null = null;
  const subscription = localSubscription(options, {
    refused: (status, error) => new CapshugApiError(status, { error }),
    runNext: controls.runNext,
    requireAccount: () => account.requireAccount(),
  });
  const {
    medicineStore,
    doseStore,
    deviceStore,
    preferenceStore,
    achievementStore,
    importStore,
    rhythmStore,
    alarmsOf,
    forgetDevices,
    forgetAchievements,
    forgetImport,
  } = inMemoryDatabase(newId);
  const devicesContext = { reminders: deviceStore, accountId: localAccountId, now };
  const drafts = localDraftModel(now);
  const writer = localChapterModel();
  const language = (): RhythmLanguage =>
    options.language?.().toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  const catalog = createLocalCatalog(options.catalog ?? catalogSample);
  const context = createDosesContext({
    store: medicineStore,
    doses: doseStore,
    rules: {
      limits: {
        medicinesPerAccount: limits.medicinesPerAccount,
        recentActivity: limits.recentActivity,
      },
      unitFits,
      unitForForm,
      newMedicineDefaults,
      doseWindows,
      doseTiming,
      deleteReopens,
      inListOrder,
      isRunningLow,
      runsOut,
      doseVerb,
    },
    accountId: localAccountId,
    now,
    newId,
  });
  const achievementsContext = { ...context, achievements: achievementStore, badgeTargets };
  const preferencesContext = { ...context, reminders: preferenceStore };
  const importsContext = { ...context, imports: importStore };

  const rhythmContext = { ...context, rhythm: rhythmStore };

  async function awarding(changes: DoseChanges) {
    await awardAchievements(achievementsContext, changes);
    await unlockChapters(rhythmContext, changes);
    return changes;
  }

  async function begin(operation: Operation) {
    await controls.runNext(operation);
    account.requireAccount();
  }

  async function beginChange(operation: Operation) {
    await begin(operation);
    subscription.requireSubscription();
  }

  return {
    newId,
    timeZone: () => options.timeZone?.() ?? "UTC",
    ...account.methods,
    ...subscription.methods,
    async deleteAccount() {
      await account.methods.deleteAccount();
      await medicineStore.deleteOwnedBy(localAccountId);
      forgetDevices();
      forgetAchievements();
      forgetImport();
    },
    alarmsOf,
    lastEmail: account.lastEmail,
    anotherDevice: account.anotherDevice,
    openLink: account.openLink,
    requireAccount: () => account.requireAccount(),
    subscribe: subscription.subscribe,
    lapse: ({ hadPlan = true }: { hadPlan?: boolean } = {}) => {
      planEndedAt = hadPlan ? now() : null;
      subscription.lapse();
    },
    holdNext: controls.holdNext,
    failNext: controls.failNext,
    ai: drafts.controls,
    chapterModel: writer.controls,
    catalog,
    async listMedicines(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listMedicines");
      stopIfAborted(signal);
      return checked(medicinesSchema, await refusing(() => listMedicines(context)));
    },
    async medicineInfo(medicineId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("medicineInfo");
      stopIfAborted(signal);
      return checked(
        medicineInfoSchema,
        await refusing(() => readMedicineInfo(context, catalog.catalog, medicineId)),
      );
    },
    async catalogMedicines(name: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await controls.runNext("catalogMedicines");
      const search = parse(catalogSearchSchema, { name });
      stopIfAborted(signal);
      return checked(
        catalogMedicinesSchema,
        await suggestCatalogMedicines(catalog.catalog, search.name, limits),
      );
    },
    async medicineActivity(medicineId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("medicineActivity");
      stopIfAborted(signal);
      return checked(
        medicineActivitySchema,
        await refusing(() => readMedicineActivity(context, medicineId)),
      );
    },
    async createMedicine(input: CreateMedicine) {
      await beginChange("createMedicine");
      const parsed = parse(createMedicineSchema, input);
      const timeZone = options.timeZone?.() ?? "UTC";
      if (!timeZoneSchema.safeParse(timeZone).success) fail(400, "invalid_input");
      return checked(
        medicineSchema,
        await refusing(() => createMedicine(context, parsed, timeZone)),
      );
    },
    async draftMedicines(input: DraftMedicines) {
      await beginChange("draftMedicines");
      const source = parse(draftMedicinesSchema, input);
      const { drafts: read } =
        "drafts" in source
          ? {
              drafts: source.drafts.map((draft) => ({
                ...draft,
                activeIngredient: null,
                catalogCode: null,
              })),
            }
          : drafts.draft();
      return checked(medicineDraftsSchema, { drafts: await matchCatalog(catalog.catalog, read) });
    },
    async updateMedicine(medicineId: string, input: UpdateMedicine) {
      await beginChange("updateMedicine");
      const changes = parse(updateMedicineSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => updateMedicine(context, medicineId, changes)),
      );
    },
    async deleteMedicine(medicineId: string) {
      await beginChange("deleteMedicine");
      await refusing(() => deleteMedicine(context, medicineId));
    },
    async pauseMedicine(medicineId: string, input: PauseMedicine) {
      await beginChange("pauseMedicine");
      const { until } = parse(pauseMedicineSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => pauseMedicine(context, medicineId, until)),
      );
    },
    async resumeMedicine(medicineId: string) {
      await beginChange("resumeMedicine");
      return checked(medicineSchema, await refusing(() => resumeMedicine(context, medicineId)));
    },
    async archiveMedicine(medicineId: string) {
      await beginChange("archiveMedicine");
      return checked(medicineSchema, await refusing(() => archiveMedicine(context, medicineId)));
    },
    async restoreMedicine(medicineId: string) {
      await beginChange("restoreMedicine");
      return checked(medicineSchema, await refusing(() => restoreMedicine(context, medicineId)));
    },
    async setCourseEnd(medicineId: string, input: CourseEnd) {
      await beginChange("setCourseEnd");
      const end = parse(courseEndSchema, input);
      return checked(medicineSchema, await refusing(() => setCourseEnd(context, medicineId, end)));
    },
    async recordStock(medicineId: string, input: StockMovementInput) {
      await beginChange("recordStock");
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
      const today = await refusing(() => readToday(context, query.date));
      const stopsAt = subscription.active() ? null : remindersStopAt(planEndedAt ?? createdAt);
      return checked(todaySchema, {
        ...today,
        remindersStopOn: stopsAt === null ? null : localDateOf(stopsAt, today.timeZone ?? "UTC"),
        remindersStopAt: stopsAt,
        remindersStopReason: subscription.active()
          ? null
          : planEndedAt === null
            ? "never_subscribed"
            : "plan_ended",
      });
    },
    async widgetSnapshot(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("widgetSnapshot");
      return checked(widgetSnapshotSchema, {
        ...(await refusing(() => readUpcoming(context))),
        medicines: await refusing(() => readWidgetMedicines(context)),
        subscriptionRequired: !subscription.active(),
      });
    },
    async takeDoses(input: TakeDoses) {
      await beginChange("takeDoses");
      const { doses, takenAt } = parse(takeDosesSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await takeDoses(context, doses, takenAt))),
      );
    },
    async skipDoses(input: DoseVersions) {
      await beginChange("skipDoses");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => skipDoses(context, doses)));
    },
    async undoDoses(input: DoseVersions) {
      await beginChange("undoDoses");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => undoDoses(context, doses)));
    },
    async snoozeDoses(input: SnoozeDoses) {
      await beginChange("snoozeDoses");
      const { doses, minutes, snoozedAt } = parse(snoozeDosesSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(() => snoozeDoses(context, doses, minutes, snoozedAt)),
      );
    },
    async takeAsNeeded(medicineId: string, input: TakeAsNeeded) {
      await beginChange("takeAsNeeded");
      const dose = parse(takeAsNeededSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await takeAsNeeded(context, medicineId, dose))),
      );
    },
    async history(date: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("history");
      const query = parse(historyQuerySchema, { date });
      return checked(historySchema, await refusing(() => readHistory(context, query.date)));
    },
    async editDose(doseId: string, input: EditDose) {
      await beginChange("editDose");
      const edit = parse(editDoseSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await editDose(context, doseId, edit))),
      );
    },
    async deleteDoses(input: DoseVersions) {
      await beginChange("deleteDoses");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => deleteDoses(context, doses)));
    },
    async editRefill(refillId: string, input: EditRefill) {
      await beginChange("editRefill");
      const changes = parse(editRefillSchema, input);
      return checked(medicineSchema, await refusing(() => editRefill(context, refillId, changes)));
    },
    async deleteRefill(refillId: string) {
      await beginChange("deleteRefill");
      return checked(medicineSchema, await refusing(() => deleteRefill(context, refillId)));
    },
    async report(query: ReportQuery, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("report");
      const parsed = parse(reportQuerySchema, query);
      return checked(reportSchema, await refusing(() => readReport(context, parsed)));
    },
    async reportPdf(query: ReportPdfQuery, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("reportPdf");
      const parsed = parse(reportPdfQuerySchema, query);
      const pdf = await refusing(() =>
        readReportPdf(context, parsed, (key, values) => translator(parsed.language)(key, values)),
      );
      return pdf.bytes;
    },
    async achievements(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("achievements");
      return checked(achievementsSchema, await readAchievements(achievementsContext));
    },
    async rhythm(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythm");
      return checked(rhythmSchema, await readRhythm(context));
    },
    async rhythmProfile(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythmProfile");
      return checked(rhythmProfileSchema, await readProfile(rhythmContext, language()));
    },
    async writeChapter(milestone: ChapterMilestone, input: WriteChapter) {
      await begin("writeChapter");
      const { sentences } = parse(writeChapterSchema, input);
      return checked(
        rhythmChapterSchema,
        await refusing(() =>
          writeChapter(rhythmContext, milestone, language(), async (facts) => {
            const fromPhone = sentences === null ? null : chapterSentences(facts, sentences);
            return fromPhone ?? writer.write(facts);
          }),
        ),
      );
    },
    async rhythmMonth(month: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythmMonth");
      return checked(
        rhythmMonthSchema,
        await refusing(() => readMonth(rhythmContext, month, language())),
      );
    },
    async writeMonth(month: string, input: WriteChapter) {
      await begin("writeMonth");
      const { sentences } = parse(writeChapterSchema, input);
      return checked(
        rhythmMonthSchema,
        await refusing(() =>
          writeMonth(rhythmContext, month, language(), async (facts) => {
            const fromPhone = sentences === null ? null : chapterSentences(facts, sentences);
            return fromPhone ?? writer.write(facts);
          }),
        ),
      );
    },
    async summarizeMonth(month: string) {
      const summary = await summarizeMonth(
        context,
        month,
        options.timeZone?.() ?? "UTC",
        await achievementStore.earned(localAccountId),
      );
      if (summary !== null) await rhythmStore.keepMonth(localAccountId, summary, now());
      return summary;
    },
    async legacyImportReceipt(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("legacyImportReceipt");
      const { receipt } = checked(legacyImportStatusSchema, {
        receipt: await legacyImportReceipt(importsContext),
      });
      return receipt;
    },
    async importLegacyData(input: LegacyImportPayload) {
      await begin("importLegacyData");
      const plan = normalizeLegacyImport(parse(legacyImportPayloadSchema, input));
      return checked(
        legacyImportResultSchema,
        await refusing(() => importLegacy(importsContext, plan)),
      );
    },
    async listDevices(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listDevices");
      return checked(devicesSchema, await listDevices(devicesContext));
    },
    async registerDevice(input: RegisterDevice) {
      await begin("registerDevice");
      const device = parse(registerDeviceSchema, input);
      return checked(deviceSchema, await refusing(() => registerDevice(devicesContext, device)));
    },
    async removeDevice(deviceId: string) {
      await begin("removeDevice");
      await removeDevice(devicesContext, deviceId);
    },
    async reportAlarmCoverage(deviceId: string, input: AlarmCoverage) {
      await begin("reportAlarmCoverage");
      const { doseIds } = parse(alarmCoverageSchema, input);
      await refusing(() => reportAlarms(devicesContext, deviceId, doseIds));
    },
    async reminderPreferences(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("reminderPreferences");
      return checked(reminderPreferencesSchema, await reminderPreferences(preferencesContext));
    },
    async updateReminderPreferences(input: UpdateReminderPreferences) {
      await begin("updateReminderPreferences");
      const changes = parse(updateReminderPreferencesSchema, input);
      const timeZone = options.timeZone?.() ?? "UTC";
      if (!timeZoneSchema.safeParse(timeZone).success) fail(400, "invalid_input");
      return checked(
        reminderPreferencesSchema,
        await refusing(() => updateReminderPreferences(preferencesContext, changes, timeZone)),
      );
    },
    async followTimeZone(input: PersonTimeZone) {
      await begin("followTimeZone");
      const { timeZone } = parse(personTimeZoneSchema, input);
      return checked(personTimeZoneSchema, await refusing(() => followTimeZone(context, timeZone)));
    },
  } satisfies CapshugClient & {
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
    ai: DraftModelControls;
    chapterModel: ChapterModelControls;
    summarizeMonth(month: string): Promise<MonthSummary | null>;
    catalog: { unreachable: boolean };
    requireAccount(): unknown;
    lastEmail: typeof account.lastEmail;
    anotherDevice: typeof account.anotherDevice;
    openLink: (link: string) => Promise<void>;
    subscribe(): void;
    lapse(): void;
    alarmsOf(deviceId: string): string[];
  };
}

export type LocalCapshugClient = ReturnType<typeof createLocalCapshugClient>;
