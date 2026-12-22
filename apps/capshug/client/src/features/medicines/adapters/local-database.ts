import { hasBasicTracking, hasImportedMedicines, type Badge } from "@capshug/contracts";
import type {
  isMissedBy as missedBy,
  AchievementStore,
  ImportStore,
  PreferenceStore,
} from "@capshug/server/domain";
import { localDevices } from "./local-devices.ts";
import { localDoseStore } from "./local-dose-store.ts";
import { localMedicineStore } from "./local-medicine-store.ts";
import { localRhythm } from "./local-rhythm.ts";
import {
  countNonArchived,
  emptyTables,
  isTakenBySelf,
  selfOf,
  type LocalTables,
} from "./local-tables.ts";

function localAchievements(tables: LocalTables): AchievementStore<Badge> {
  return {
    takenDoses: async () =>
      tables.doses
        .filter(isTakenBySelf(tables))
        .flatMap(({ source, dueAt, takenAt }) =>
          takenAt === null ? [] : [{ source, dueAt, takenAt }],
        ),
    earned: async () => tables.earned,
    async award(_accountId, badges, earnedAt) {
      const known = new Set(tables.earned.map(({ badge }) => badge));
      tables.earned = [
        ...tables.earned,
        ...badges.filter((badge) => !known.has(badge)).map((badge) => ({ badge, earnedAt })),
      ];
    },
  };
}

function localImports(tables: LocalTables): ImportStore<Badge> {
  return {
    receipt: async () => tables.receipt,
    async saveImport(_accountId, imported, importedMedicines, badges) {
      if (tables.receipt) return "already_imported";
      tables.receipt = imported;
      for (const {
        medicine,
        schedules: revisions,
        pause,
        doses: records,
        movements: moved,
      } of importedMedicines) {
        tables.medicines = [...tables.medicines, medicine];
        tables.schedules = [
          ...tables.schedules,
          ...revisions.map((revision) => ({ ...revision, medicineId: medicine.id })),
        ];
        if (pause) tables.pauses = [...tables.pauses, { ...pause, medicineId: medicine.id }];
        tables.doses = [...tables.doses, ...records];
        tables.movements = [
          ...tables.movements,
          ...moved.map((movement) => ({ ...movement, medicineId: medicine.id })),
        ];
      }
      const known = new Set(tables.earned.map(({ badge }) => badge));
      tables.earned = [...tables.earned, ...badges.filter(({ badge }) => !known.has(badge))];
      return "saved";
    },
  };
}

export function inMemoryDatabase(newId: () => string, isMissedBy: typeof missedBy) {
  const tables = emptyTables();
  const { rhythmStore, forgetRhythm } = localRhythm(async () =>
    tables.doses
      .filter(isTakenBySelf(tables))
      .flatMap(({ status, takenAt }) => (status === "taken" && takenAt ? [takenAt] : []))
      .sort(),
  );
  const preferenceStore: PreferenceStore = {
    preferences: async () => (selfOf(tables) ? tables.preferences : undefined),
    async setPreferences(_accountId, changes) {
      if (selfOf(tables)) tables.preferences = { ...tables.preferences, ...changes };
    },
  };

  return {
    medicineStore: localMedicineStore(tables),
    doseStore: localDoseStore(tables, newId, isMissedBy),
    ...localDevices(() => tables.doses.map(({ id }) => id)),
    preferenceStore,
    achievementStore: localAchievements(tables),
    importStore: localImports(tables),
    basicTracking: () => hasBasicTracking(tables.receipt, countNonArchived(tables)),
    returning: () => hasImportedMedicines(tables.receipt),
    rhythmStore,
    forgetAchievements: () => {
      tables.earned = [];
      forgetRhythm();
    },
    forgetImport: () => {
      tables.receipt = undefined;
    },
  };
}
