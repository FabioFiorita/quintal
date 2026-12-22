import { account } from "./features/account/session.ts";

export type { CapshugClient } from "./client.ts";
export { CapshugApiError, CapshugOfflineError, endsSession } from "./errors.ts";
export { CapshugClientProvider, useCapshugClient, useNewId } from "./provider.ts";
export type { PurchasesUserId } from "@quintal/subscriptions/client";
export {
  subscriptionQueryOptions,
  useRefreshSubscription,
  useSubscription,
  useSubscriptionManagement,
} from "./features/subscription/subscription.ts";
export {
  createCapshugClient,
  type CapshugClientOptions,
} from "./features/medicines/adapters/http.ts";
export {
  createCapshugQueryClient,
  type CapshugQueryClientOptions,
} from "./features/offline/query-client.ts";
export { keepOffline, type OfflineStorage } from "./features/offline/persist.ts";
export { useEditConflict, useIsOffline } from "@quintal/api/client";
export { useArchiveMedicine, useRestoreMedicine } from "./features/medicines/archive-medicine.ts";
export { useSetCourseEnd, type SetCourseEndVariables } from "./features/medicines/course-end.ts";
export { useCreateMedicine } from "./features/medicines/create-medicine.ts";
export { useDraftMedicines } from "./features/drafts/draft-medicines.ts";
export { useDeleteMedicine } from "./features/medicines/delete-medicine.ts";
export { medicineChange, refreshAfterChangesElsewhere } from "./features/medicines/keys.ts";
export { useMedicineActivity } from "./features/medicines/medicine-activity.ts";
export { useCatalogMedicines } from "./features/medicines/catalog-medicines.ts";
export { useMedicineInfo } from "./features/medicines/medicine-info.ts";
export {
  medicinesQueryOptions,
  useMedicine,
  useMedicines,
} from "./features/medicines/medicines.ts";
export {
  usePauseMedicine,
  useResumeMedicine,
  type PauseMedicineVariables,
} from "./features/medicines/pause-medicine.ts";
export { useRecordStock, type RecordStockVariables } from "./features/medicines/record-stock.ts";
export {
  updateMedicineMutationOptions,
  useUpdateMedicine,
  type UpdateMedicineVariables,
} from "./features/medicines/update-medicine.ts";
export {
  personChange,
  useCreatePerson,
  useDeletePerson,
  usePeople,
  useUpdatePerson,
} from "./features/people/people.ts";
export { dayQueryOptions, useDay } from "./features/doses/day.ts";
export { isOnDay } from "./features/doses/resolved.ts";
export {
  phoneTimeZoneToFollow,
  timeZoneChange,
  useFollowTimeZone,
} from "./features/time-zone/follow-time-zone.ts";
export { doseChange } from "./features/doses/keys.ts";
export { isDoseTaken, onKeptDoseLost, takenDoseTimings } from "./features/doses/dose-taken.ts";
export { addedMedicineVia } from "./features/medicines/medicine-added.ts";
export {
  firstMedicineOnDevice,
  madeFirstMedicineQueryOptions,
  type FirstMedicine,
  type FirstMedicineOnDevice,
} from "./features/medicines/first-medicine.ts";
export { useSkipDoses } from "./features/doses/skip-doses.ts";
export { useTakeAsNeeded, type TakeAsNeededVariables } from "./features/doses/take-as-needed.ts";
export { useDosesWaiting, useRecordingDose } from "./features/doses/waiting.ts";
export {
  takeDosesMutationOptions,
  useTakeDoses,
  type TakeDosesVariables,
} from "./features/doses/take-doses.ts";
export { snoozeDosesMutationOptions, useSnoozeDoses } from "./features/doses/snooze-doses.ts";
export { useUndoDoses } from "./features/doses/undo-doses.ts";
export { useReminderPreferences } from "./features/reminders/reminder-preferences.ts";
export {
  updateReminderPreferencesMutationOptions,
  useUpdateReminderPreferences,
} from "./features/reminders/update-reminder-preferences.ts";
export {
  registerDeviceMutationOptions,
  useRegisterDevice,
} from "./features/reminders/register-device.ts";
export { useDeleteDoses } from "./features/history/delete-doses.ts";
export { useDeleteRefill } from "./features/history/delete-refill.ts";
export { useEditDose, type EditDoseVariables } from "./features/history/edit-dose.ts";
export { useEditRefill, type EditRefillVariables } from "./features/history/edit-refill.ts";
export { historyQueryOptions, useHistory } from "./features/history/history.ts";
export { useRhythmMonth, useWriteMonth } from "./features/reports/months.ts";
export { useRhythmProfile, useWriteChapter } from "./features/reports/chapters.ts";
export { useRhythm } from "./features/reports/rhythm.ts";
export { useReport } from "./features/reports/report.ts";
export { useReportPdf } from "./features/reports/report-pdf.ts";
export { useAchievements } from "./features/achievements/achievements.ts";
export { importLegacyDataMutationOptions } from "./features/imports/import-legacy-data.ts";
export { legacyImportKey } from "./features/imports/keys.ts";
export { legacyImportReceiptQueryOptions } from "./features/imports/legacy-import-receipt.ts";

export const {
  changeNameMutationOptions,
  sessionQueryOptions,
  signOutMutationOptions,
  useAddSignInMethod,
  useChangeName,
  useChangePassword,
  useConfirmTwoFactor,
  useDeleteAccount,
  useRequestPasswordReset,
  useResendVerification,
  useSession,
  useSetUpTwoFactor,
  useSignIn,
  useSignInMethods,
  useSignInWithIdToken,
  useSignOut,
  useSignOutDevice,
  useSignOutOtherDevices,
  useSignUp,
  useSignedInDevices,
  useTurnOffTwoFactor,
  useVerifyTwoFactor,
} = account;
