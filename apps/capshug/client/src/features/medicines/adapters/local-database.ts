import { hasBasicTracking, hasImportedMedicines, type Badge } from "@capshug/contracts";
import type {
  isMissedBy as missedBy,
  AchievementStore,
  DoseRecord,
  DoseStore,
  EarnedBadge,
  ImportStore,
  LegacyImportReceipt,
  MedicineRecord,
  MedicineState,
  MedicineStore,
  Pause,
  Person,
  PreferenceStore,
  ScheduleRevision,
  StockMark,
} from "@capshug/server/domain";

import { fail } from "./local-validation.ts";
import { localRhythm } from "./local-rhythm.ts";
import { localDevices } from "./local-devices.ts";

export const localAccountId = "local-account";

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
}

type StoredDose = Omit<DoseRecord, "label">;

const settled: readonly DoseRecord["status"][] = ["taken", "skipped", "missed"];

export function inMemoryDatabase(newId: () => string, isMissedBy: typeof missedBy) {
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
    const stockMarks: StockMark[] = [];
    for (const movement of movements.filter(({ medicineId }) => medicineId === medicine.id)) {
      stockTotal += movement.quantity;
      if (movement.kind !== "dose") {
        const { priceCents, currency } = movement;
        stockMarks.push({ priceCents, currency });
      }
    }
    return {
      medicine,
      timeZone: person!.timeZone,
      schedules: current.map(revisionOf),
      stockTotal,
      stockMarks,
      pauses: pauses
        .filter(
          (pause) =>
            pause.medicineId === medicine.id && (pause.endsAt === null || pause.endsAt >= since),
        )
        .reverse(),
      doses: recent.map(withLabel),
      rules: Object.fromEntries([...current, ...referenced].map(({ id, rule }) => [id, rule])),
      anchors,
    };
  }

  function countNonArchived() {
    return medicines.filter(({ status }) => status !== "archived").length;
  }

  function requireSpace(limit: number | undefined) {
    if (limit !== undefined && countNonArchived() >= limit) {
      fail(402, "subscription_required");
    }
  }

  function archived(medicineId: string) {
    return medicines.some(({ id, status }) => id === medicineId && status === "archived");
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
    const available = movements.reduce(
      (total, movement) =>
        movement.medicineId === dose.medicineId ? total + movement.quantity : total,
      0,
    );
    movements = [
      ...movements,
      {
        id,
        medicineId: dose.medicineId,
        kind: "dose",
        quantity: Math.max(quantity, -Math.max(0, Math.round(available * 1000) / 1000)),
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
    countMedicines: async (_accountId, filter) =>
      filter === "nonArchived" ? countNonArchived() : medicines.length,
    async insertMedicine(medicine, revisions, firstStock, limit) {
      requireSpace(limit);
      medicines = [...medicines, medicine];
      schedules = [
        ...schedules,
        ...revisions.map((revision) => ({ ...revision, medicineId: medicine.id })),
      ];
      if (firstStock) {
        movements = [...movements, { ...firstStock, medicineId: medicine.id, doseId: null }];
      }
    },
    async updateMedicine({ createdAt: _createdAt, status: _status, ...medicine }, changes, at) {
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
      if (archived(medicineId)) fail(409, "medicine_archived");
      const saved = pauses.some(({ id }) => id === pause.id);
      pauses = saved
        ? pauses.map((stored) =>
            stored.id === pause.id ? { ...stored, endsAt: pause.endsAt } : stored,
          )
        : [...pauses, { ...pause, medicineId }];
      changeMedicine(medicineId, { status: "paused", updatedAt });
    },
    async activate(medicineId, action, at, limit) {
      if (action === "resume" && archived(medicineId)) fail(409, "medicine_archived");
      if (action === "restore") requireSpace(limit);
      changeMedicine(medicineId, { status: "active", updatedAt: at });
      endOpenPauses(medicineId, at);
    },
    async archive(medicineId, span, updatedAt) {
      endOpenPauses(medicineId, updatedAt);
      pauses = [...pauses, { ...span, medicineId }];
      changeMedicine(medicineId, { status: "archived", updatedAt });
    },
    async setCourseEnd(medicineId, end, updatedAt) {
      changeMedicine(medicineId, { ...end, updatedAt });
    },
    async insertMovement(medicineId, movement, boxSize, updatedAt) {
      movements = [...movements, { ...movement, medicineId, doseId: null }];
      changeMedicine(medicineId, { countsStock: true, boxSize, updatedAt });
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
    endedPauses: async (medicineId, now, limit) =>
      pauses
        .flatMap(({ startsAt, endsAt, ...pause }) =>
          pause.medicineId === medicineId && endsAt !== null && endsAt <= now
            ? [{ startsAt, endsAt }]
            : [],
        )
        .toReversed()
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
        .slice(0, limit),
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
      const applied: string[] = [];
      for (const write of writes) {
        const { dose } = write;
        if (write.kind === "take" || write.kind === "skip") {
          if (
            !doses.some(
              (stored) =>
                stored.id === dose.id &&
                stored.version === dose.version &&
                (stored.status === "pending" || stored.status === "missed"),
            )
          )
            continue;
          applied.push(dose.id);
        }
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
      return applied;
    },
    async insertAsNeeded({ label: _label, ...dose }, movementId, quantity) {
      if (!doses.some(({ id }) => id === dose.id)) doses = [...doses, dose];
      recordDoseMovement(dose.id, movementId, quantity, 1);
    },
    historyImportedAt: async () => (receipt?.dosesCount ? receipt.importedAt : undefined),
    async recordMissed(now) {
      doses = doses.map((dose) =>
        isMissedBy(withLabel(dose), now) ? { ...dose, status: "missed" } : dose,
      );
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
          ...moved.map((movement) => ({ ...movement, medicineId: medicine.id })),
        ];
      }
      const known = new Set(earned.map(({ badge }) => badge));
      earned = [...earned, ...badges.filter(({ badge }) => !known.has(badge))];
      return "saved";
    },
  };

  const { rhythmStore, forgetRhythm } = localRhythm(async () =>
    doses.flatMap(({ status, takenAt }) => (status === "taken" && takenAt ? [takenAt] : [])).sort(),
  );
  const preferenceStore: PreferenceStore = {
    preferences: async () => (person ? preferences : undefined),
    async setPreferences(_accountId, changes) {
      if (person) preferences = { ...preferences, ...changes };
    },
  };

  return {
    medicineStore,
    doseStore,
    ...localDevices(() => doses.map(({ id }) => id)),
    preferenceStore,
    achievementStore,
    importStore,
    basicTracking: () => hasBasicTracking(receipt, countNonArchived()),
    returning: () => hasImportedMedicines(receipt),
    rhythmStore,
    forgetAchievements: () => {
      earned = [];
      forgetRhythm();
    },
    forgetImport: () => {
      receipt = undefined;
    },
  };
}
