import { achievementStore } from "./features/achievements/store.ts";
import { doseStore } from "./features/medicines/doses/store.ts";
import { importStore } from "./features/imports/store.ts";
import { medicineStore } from "./features/medicines/store.ts";
import { reminderStore } from "./features/reminders/store.ts";
import { rhythmStore } from "./features/rhythm/store.ts";

export function capshugStores(db: D1Database) {
  return {
    medicines: medicineStore(db),
    doses: doseStore(db),
    reminders: reminderStore(db),
    achievements: achievementStore(db),
    rhythm: rhythmStore(db),
    imports: importStore(db),
  };
}
