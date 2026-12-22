export {
  createDosesContext,
  deleteDoses,
  editDose,
  readHistory,
  readMedicineActivity,
  readToday,
  readUpcoming,
  skipDoses,
  snoozeDoses,
  takeAsNeeded,
  takeDoses,
  undoDoses,
  type DoseChanges,
  type DoseStore,
  type DosesContext,
} from "./src/features/doses/domain.ts";
export type { DoseRecord } from "./src/features/doses/plan.pure.ts";
export {
  listDevices,
  registerDevice,
  reminderPreferences,
  removeDevice,
  reportAlarms,
  updateReminderPreferences,
  type DevicesContext,
  type DeviceStore,
  type PreferencesContext,
  type PreferenceStore,
  type ReminderStore,
} from "./src/features/reminders/domain.ts";
export type { ReminderDevice } from "./src/features/reminders/notices.pure.ts";
export { followTimeZone } from "./src/features/time-zone/domain.ts";
export {
  readMonth,
  readProfile,
  readRhythm,
  summarizeMonth,
  unlockChapters,
  unlockReachedChapters,
  writeChapter,
  writeMonth,
  type RhythmLanguage,
  type RhythmMonth,
  type RhythmStore,
  type StoredChapter,
} from "./src/features/rhythm/domain.ts";
export type { MonthSummary } from "./src/features/rhythm/months.pure.ts";
export { isMissedBy } from "./src/features/doses/status.pure.ts";
export { localDateOf } from "./src/features/medicines/occurrences.pure.ts";
export {
  archiveMedicine,
  createMedicine,
  deleteMedicine,
  deleteRefill,
  editRefill,
  listMedicines,
  matchCatalog,
  MedicinesError,
  pauseMedicine,
  readMedicineInfo,
  suggestCatalogMedicines,
  recordStock,
  restoreMedicine,
  resumeMedicine,
  setCourseEnd,
  statusFor,
  updateMedicine,
  type DoseMove,
  type MedicineRecord,
  type MedicineState,
  type MedicineStore,
  type Pause,
  type NamedPerson,
  type Refill,
  type ScheduleRevision,
  type StockMark,
  type StockMovement,
} from "./src/features/medicines/domain.ts";
export {
  createPerson,
  deletePerson,
  listPeople,
  updatePerson,
} from "./src/features/people/domain.ts";
export {
  readReport,
  readReportPdf,
  type ReportPdfQuery,
  type ReportQuery,
} from "./src/features/reports/domain.ts";
export type { Report } from "./src/features/reports/report.pure.ts";
export type { ReportPdf } from "./src/features/reports/report-pdf.pure.ts";
export {
  awardAchievements,
  awardReachedBadges,
  readAchievements,
  type AchievementStore,
} from "./src/features/achievements/domain.ts";
export type { EarnedBadge } from "./src/features/achievements/achievements.pure.ts";
export {
  catalogSample,
  createLocalCatalog,
  type CatalogEntry,
} from "./src/integrations/catalog/local.pure.ts";
export {
  importLegacy,
  legacyImportReceipt,
  type ImportStore,
  type LegacyImportReceipt,
} from "./src/features/imports/domain.ts";
export { readWidgetMedicines } from "./src/features/widgets/domain.ts";
