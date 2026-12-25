import { toThousandths } from "@quintal/api/contracts/rules";
import { doseStatuses } from "@capshug/contracts";
import type { isMissedBy as missedBy, DoseRecord, DoseStore } from "@capshug/server/domain";
import {
  localAccountId,
  medicinesOf,
  selfOf,
  withLabel,
  type LocalTables,
  type StoredDose,
} from "./local-tables.ts";

export function localDoseStore(
  tables: LocalTables,
  newId: () => string,
  isMissedBy: typeof missedBy,
): DoseStore {
  function changeDose(
    dose: DoseRecord,
    from: readonly DoseRecord["status"][],
    change: Partial<StoredDose>,
  ) {
    tables.doses = tables.doses.map((stored) =>
      stored.id === dose.id && stored.version === dose.version && from.includes(stored.status)
        ? { ...stored, ...change, version: dose.version + 1 }
        : stored,
    );
  }

  function recordDoseMovement(doseId: string, id: string, quantity: number, version: number) {
    const dose = tables.doses.find(
      (stored) => stored.id === doseId && stored.status === "taken" && stored.version === version,
    );
    if (
      !dose?.takenAt ||
      tables.movements.some((movement) => movement.id === id || movement.doseId === doseId)
    ) {
      return;
    }
    const available = tables.movements.reduce(
      (total, movement) =>
        movement.medicineId === dose.medicineId ? total + movement.quantity : total,
      0,
    );
    tables.movements = [
      ...tables.movements,
      {
        id,
        medicineId: dose.medicineId,
        kind: "dose",
        quantity: Math.max(quantity, -Math.max(0, toThousandths(available))),
        priceCents: null,
        currency: null,
        doseId,
        occurredAt: dose.takenAt,
      },
    ];
  }

  function removeDoseMovement(doseId: string) {
    tables.movements = tables.movements.filter((movement) => movement.doseId !== doseId);
  }

  const doseStore: DoseStore = {
    async applyPlan(changes) {
      const removed = new Set(changes.flatMap(({ remove }) => remove));
      tables.doses = tables.doses.filter(
        ({ id, status }) => !(removed.has(id) && status === "pending"),
      );
      for (const { medicineId, insert } of changes) {
        for (const planned of insert) {
          const slotTaken = tables.doses.some(
            ({ seriesId, localDue }) =>
              seriesId === planned.seriesId && localDue === planned.localDue,
          );
          if (slotTaken) continue;
          tables.doses = [
            ...tables.doses,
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
      tables.doses = tables.doses.filter(({ id, status }) => !(removed.has(id) && open(status)));
      tables.doses = tables.doses.map((dose) => {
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
      tables.doses
        .filter(({ id }) => ids.includes(id))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map((dose) => withLabel(tables, dose)),
    dosesDue: async (_accountId, from, until, personId) => {
      const own = new Set(medicinesOf(tables, personId).map(({ id }) => id));
      return tables.doses
        .filter(({ dueAt, medicineId }) => dueAt >= from && dueAt < until && own.has(medicineId))
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
        .map((dose) => withLabel(tables, dose));
    },
    endedPauses: async (medicineId, now, limit) =>
      tables.pauses
        .flatMap(({ startsAt, endsAt, ...pause }) =>
          pause.medicineId === medicineId && endsAt !== null && endsAt <= now
            ? [{ startsAt, endsAt }]
            : [],
        )
        .toReversed()
        .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
        .slice(0, limit),
    recentDoses: async (medicineId, now, limit) =>
      tables.doses
        .filter((dose) => dose.medicineId === medicineId)
        .map((dose) => withLabel(tables, dose))
        .filter((dose) => dose.status !== "pending" || isMissedBy(dose, now))
        .toReversed()
        .sort((a, b) => b.dueAt.localeCompare(a.dueAt))
        .slice(0, limit),
    movementOf: async (doseId) =>
      tables.movements.find((movement) => movement.doseId === doseId)?.quantity,
    doseAccount: async (doseId) =>
      tables.doses.some(({ id }) => id === doseId) ? localAccountId : undefined,
    async resolve(writes) {
      const applied: string[] = [];
      for (const write of writes) {
        const { dose } = write;
        if (write.kind === "take" || write.kind === "skip") {
          if (
            !tables.doses.some(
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
            tables.doses = tables.doses.map((stored) =>
              stored.id === dose.id &&
              stored.version === dose.version &&
              (stored.status === "pending" || stored.status === "missed")
                ? { ...stored, snoozedUntil: write.until }
                : stored,
            );
            break;
          case "undo":
            changeDose(dose, ["taken", "skipped"], { status: "pending", takenAt: null });
            if (tables.doses.some(({ id, status }) => id === dose.id && status === "pending")) {
              removeDoseMovement(dose.id);
            }
            break;
          case "edit": {
            const before = tables.doses.find(({ id }) => id === dose.id);
            changeDose(dose, doseStatuses, {
              status: write.status,
              takenAt: write.takenAt,
              amount: write.amount,
              dueAt: write.dueAt,
              localDue: write.localDue,
              ...(write.status === "pending" ? {} : { snoozedUntil: null }),
            });
            const edited = tables.doses.find(({ id }) => id === dose.id);
            if (edited === before || !edited) break;
            const { takenAt } = edited;
            if (takenAt === null) {
              removeDoseMovement(dose.id);
            } else if (tables.movements.some((movement) => movement.doseId === dose.id)) {
              tables.movements = tables.movements.map((movement) =>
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
            if (tables.doses.some(current)) removeDoseMovement(dose.id);
            tables.doses = tables.doses.filter((stored) => !current(stored));
            break;
          }
        }
      }
      return applied;
    },
    async insertAsNeeded({ label: _label, ...dose }, movementId, quantity) {
      if (!tables.doses.some(({ id }) => id === dose.id)) tables.doses = [...tables.doses, dose];
      recordDoseMovement(dose.id, movementId, quantity, 1);
    },
    async takenDoses() {
      const own = new Set(medicinesOf(tables, selfOf(tables)?.id).map(({ id }) => id));
      return tables.doses
        .flatMap(({ medicineId, status, source, dueAt, takenAt }) =>
          status === "taken" && takenAt !== null && own.has(medicineId)
            ? [{ source, dueAt, takenAt }]
            : [],
        )
        .sort((a, b) => a.takenAt.localeCompare(b.takenAt));
    },
    historyImportedAt: async () =>
      tables.receipt?.dosesCount ? tables.receipt.importedAt : undefined,
    async recordMissed(now) {
      tables.doses = tables.doses.map((dose) =>
        isMissedBy(withLabel(tables, dose), now) ? { ...dose, status: "missed" } : dose,
      );
    },
  };

  return doseStore;
}
