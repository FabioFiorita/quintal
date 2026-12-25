import type {
  DoseRecord,
  MedicineRecord,
  MedicineState,
  DoseMove,
  MedicineStore,
  NamedPerson,
  ScheduleRevision,
  StockMark,
} from "@capshug/server/domain";
import {
  countNonArchived,
  emptyTables,
  localAccountId,
  medicinesOf,
  selfOf,
  withLabel,
  type LocalTables,
  type StoredMovement,
  type StoredRevision,
} from "./local-tables.ts";
import { CapshugApiError } from "../../../product.ts";

const settled: readonly DoseRecord["status"][] = ["taken", "skipped", "missed"];

function revisionOf({ medicineId: _medicineId, ...revision }: StoredRevision): ScheduleRevision {
  return revision;
}

function isRefill(refillId: string) {
  return (movement: StoredMovement) => movement.id === refillId && movement.kind === "refill";
}

function refillOf({ id, medicineId, quantity, priceCents, currency, occurredAt }: StoredMovement) {
  return { id, medicineId, quantity, priceCents, currency, occurredAt };
}

export function localMedicineStore(tables: LocalTables): MedicineStore {
  function anchorOf(seriesId: string) {
    return tables.doses
      .filter((dose) => dose.seriesId === seriesId && settled.includes(dose.status))
      .map((dose) => (dose.status === "taken" ? (dose.takenAt ?? dose.dueAt) : dose.dueAt))
      .sort()
      .at(-1);
  }

  function stateOf(medicine: MedicineRecord, since: string): MedicineState {
    const own = tables.schedules.filter(({ medicineId }) => medicineId === medicine.id);
    const current = own.filter(({ effectiveUntil }) => effectiveUntil === null);
    const recent = tables.doses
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
    for (const movement of tables.movements.filter(
      ({ medicineId }) => medicineId === medicine.id,
    )) {
      stockTotal += movement.quantity;
      if (movement.kind !== "dose") {
        const { priceCents, currency } = movement;
        stockMarks.push({ priceCents, currency });
      }
    }
    return {
      medicine,
      timeZone: tables.people.find(({ id }) => id === medicine.personId)!.timeZone,
      schedules: current.map(revisionOf),
      stockTotal,
      stockMarks,
      pauses: tables.pauses
        .filter(
          (pause) =>
            pause.medicineId === medicine.id && (pause.endsAt === null || pause.endsAt >= since),
        )
        .reverse(),
      doses: recent.map((dose) => withLabel(tables, dose)),
      rules: Object.fromEntries([...current, ...referenced].map(({ id, rule }) => [id, rule])),
      anchors,
    };
  }

  function requireSpace(limit: number | undefined) {
    if (limit !== undefined && countNonArchived(tables) >= limit) {
      throw new CapshugApiError(402, { error: "subscription_required" });
    }
  }

  function archived(medicineId: string) {
    return tables.medicines.some(({ id, status }) => id === medicineId && status === "archived");
  }

  function changeMedicine(medicineId: string, change: Partial<MedicineRecord>) {
    tables.medicines = tables.medicines.map((medicine) =>
      medicine.id === medicineId ? { ...medicine, ...change } : medicine,
    );
  }

  function endOpenPauses(medicineId: string, at: string) {
    tables.pauses = tables.pauses.map((pause) =>
      pause.medicineId === medicineId &&
      pause.startsAt <= at &&
      (pause.endsAt === null || pause.endsAt > at)
        ? { ...pause, endsAt: at }
        : pause,
    );
  }

  function moveDoses(moves: readonly DoseMove[]) {
    tables.doses = tables.doses.map((dose) => {
      const moved = moves.find(({ id, version }) => id === dose.id && version === dose.version);
      if (!moved || dose.status !== "pending") return dose;
      const { dueAt, localDue, missedAfter } = moved;
      return { ...dose, dueAt, localDue, missedAfter, version: dose.version + 1 };
    });
  }

  function changePerson(personId: string, change: Partial<NamedPerson>) {
    tables.people = tables.people.map((person) =>
      person.id === personId ? { ...person, ...change } : person,
    );
  }

  function deleteMedicines(gone: (medicine: MedicineRecord) => boolean) {
    const ids = new Set(tables.medicines.filter(gone).map(({ id }) => id));
    const other = (row: { medicineId: string }) => !ids.has(row.medicineId);
    tables.doses = tables.doses.filter(other);
    tables.movements = tables.movements.filter(other);
    tables.pauses = tables.pauses.filter(other);
    tables.schedules = tables.schedules.filter(other);
    tables.medicines = tables.medicines.filter(({ id }) => !ids.has(id));
  }

  return {
    selfPerson: async () => selfOf(tables),
    people: async () => tables.people,
    personAccount: async (personId) =>
      tables.people.some(({ id }) => id === personId) ? localAccountId : undefined,
    async insertPerson(person, _createdAt, limit) {
      if (tables.people.length >= limit)
        throw new CapshugApiError(409, { error: "person_limit_reached" });
      tables.people = [...tables.people, person];
    },
    async renamePerson(personId, name) {
      changePerson(personId, { name });
    },
    async deletePerson(personId) {
      deleteMedicines((medicine) => medicine.personId === personId);
      tables.people = tables.people.filter(({ id }) => id !== personId);
    },
    peopleToPlan: async () => [],
    async setNextPlans() {},
    async insertSelfPerson(self) {
      if (!selfOf(tables)) tables.people = [{ ...self, name: "", isSelf: true }, ...tables.people];
    },
    async moveTimeZone(move) {
      changePerson(move.personId, { timeZone: move.timeZone });
      moveDoses(move.doses);
      for (const { medicineId, courseEndsAt } of move.courseEnds)
        changeMedicine(medicineId, { courseEndsAt, updatedAt: move.at });
    },
    medicines: async (_accountId, since, personId) =>
      medicinesOf(tables, personId).map((medicine) => stateOf(medicine, since)),
    async medicine(_accountId, medicineId, since) {
      const medicine = tables.medicines.find(({ id }) => id === medicineId);
      return medicine && stateOf(medicine, since);
    },
    medicineAccount: async (medicineId) =>
      tables.medicines.some(({ id }) => id === medicineId) ? localAccountId : undefined,
    seriesMedicines: async (seriesIds) =>
      new Map(
        tables.schedules
          .filter(({ seriesId }) => seriesIds.includes(seriesId))
          .map(({ seriesId, medicineId }) => [seriesId, medicineId]),
      ),
    movementMedicine: async (movementId) =>
      tables.movements.find(({ id }) => id === movementId)?.medicineId,
    countMedicines: async (_accountId, filter) =>
      filter === "nonArchived" ? countNonArchived(tables) : tables.medicines.length,
    async insertMedicine(medicine, revisions, firstStock, limit) {
      requireSpace(limit);
      tables.medicines = [...tables.medicines, medicine];
      tables.schedules = [
        ...tables.schedules,
        ...revisions.map((revision) => ({ ...revision, medicineId: medicine.id })),
      ];
      if (firstStock) {
        tables.movements = [
          ...tables.movements,
          { ...firstStock, medicineId: medicine.id, doseId: null },
        ];
      }
    },
    async updateMedicine(
      { createdAt: _createdAt, status: _status, ...medicine },
      changes,
      at,
      moves,
    ) {
      moveDoses(moves);
      changeMedicine(medicine.id, medicine);
      tables.schedules = [
        ...tables.schedules.map((revision) => {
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
      if (archived(medicineId)) throw new CapshugApiError(409, { error: "medicine_archived" });
      const saved = tables.pauses.some(({ id }) => id === pause.id);
      tables.pauses = saved
        ? tables.pauses.map((stored) =>
            stored.id === pause.id ? { ...stored, endsAt: pause.endsAt } : stored,
          )
        : [...tables.pauses, { ...pause, medicineId }];
      changeMedicine(medicineId, { status: "paused", updatedAt });
    },
    async activate(medicineId, action, at, limit) {
      if (action === "resume" && archived(medicineId))
        throw new CapshugApiError(409, { error: "medicine_archived" });
      if (action === "restore") requireSpace(limit);
      changeMedicine(medicineId, { status: "active", updatedAt: at });
      endOpenPauses(medicineId, at);
    },
    async archive(medicineId, span, updatedAt) {
      endOpenPauses(medicineId, updatedAt);
      tables.pauses = [...tables.pauses, { ...span, medicineId }];
      changeMedicine(medicineId, { status: "archived", updatedAt });
    },
    async setCourseEnd(medicineId, end, updatedAt) {
      changeMedicine(medicineId, { ...end, updatedAt });
    },
    async insertMovement(medicineId, movement, boxSize, updatedAt) {
      tables.movements = [...tables.movements, { ...movement, medicineId, doseId: null }];
      changeMedicine(medicineId, { countsStock: true, boxSize, updatedAt });
    },
    async refills(_accountId, from, until, personId) {
      const own = new Set(medicinesOf(tables, personId).map(({ id }) => id));
      return tables.movements
        .filter(
          ({ kind, occurredAt, medicineId }) =>
            kind === "refill" && occurredAt >= from && occurredAt < until && own.has(medicineId),
        )
        .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
        .map(refillOf);
    },
    async refill(_accountId, refillId) {
      const found = tables.movements.find(isRefill(refillId));
      return found && refillOf(found);
    },
    recentRefills: async (medicineId, limit) =>
      tables.movements
        .filter((movement) => movement.kind === "refill" && movement.medicineId === medicineId)
        .toReversed()
        .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
        .slice(0, limit)
        .map(refillOf),
    async updateRefill(refill, correction) {
      tables.movements = tables.movements.map((movement) =>
        isRefill(refill.id)(movement) ? { ...movement, ...refill } : movement,
      );
      if (correction)
        tables.movements = [
          ...tables.movements,
          { ...correction, medicineId: refill.medicineId, doseId: null },
        ];
    },
    async deleteRefill(refill, correction) {
      tables.movements = tables.movements.filter((movement) => !isRefill(refill.id)(movement));
      if (correction)
        tables.movements = [
          ...tables.movements,
          { ...correction, medicineId: refill.medicineId, doseId: null },
        ];
    },
    async deleteMedicine(medicineId) {
      deleteMedicines(({ id }) => id === medicineId);
    },
    async deleteOwnedBy() {
      const { earned, receipt } = tables;
      Object.assign(tables, { ...emptyTables(), earned, receipt });
    },
  };
}
