import {
  deleteReopens,
  doseTiming,
  takeWindow,
  doseVerb,
  doseWindows,
  inListOrder,
  isRunningLow,
  limits,
  newMedicineDefaults,
  runsOut,
  unitFits,
  unitForForm,
} from "@capshug/contracts";
import type { MedicineRules } from "./domain.ts";

export const medicineRules: MedicineRules = {
  limits: {
    medicinesPerAccount: limits.medicinesPerAccount,
    peoplePerAccount: limits.peoplePerAccount,
    recentActivity: limits.recentActivity,
  },
  unitFits,
  unitForForm,
  newMedicineDefaults,
  doseWindows,
  doseTiming,
  takeWindow,
  deleteReopens,
  inListOrder,
  isRunningLow,
  runsOut,
  doseVerb,
};
