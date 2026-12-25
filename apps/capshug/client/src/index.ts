import { capshug } from "./product.ts";

export {
  CapshugApiError,
  CapshugOfflineError,
  refusal,
  refusedWith,
  useCapshugClient,
} from "./product.ts";
export type { CapshugClient } from "./client.ts";
export type { PurchasesUserId } from "@quintal/subscriptions/client";
export {
  createCapshugClient,
  type CapshugClientOptions,
} from "./features/medicines/adapters/http.ts";
export { endsSession, useEditConflict, useIsOffline } from "@quintal/api/client";
export { createCapshugQueryClient, keepOffline } from "./features/offline/query-client.ts";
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
  madeFirstMedicineQueryOptions,
  type FirstMedicine,
  type FirstMedicineOnDevice,
} from "./features/medicines/first-medicine.ts";
export {
  firstRunFlow,
  firstRunOnDevice,
  type FirstRunFlow,
  type FirstRunOnDevice,
} from "./features/onboarding/flow.ts";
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
export {
  updateReminderPreferencesMutationOptions,
  useReminderPreferences,
  useUpdateReminderPreferences,
} from "./features/reminders/reminder-preferences.ts";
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
  ClientProvider: CapshugClientProvider,
  sessionQueryOptions,
  signOutMutationOptions,
  subscriptionQueryOptions,
  useAddSignInMethod,
  useChangeName,
  useChangePassword,
  useConfirmTwoFactor,
  useDeleteAccount,
  useNewId,
  useRefreshSubscription,
  useRequestPasswordReset,
  useResendVerification,
  useSession,
  useSetUpTwoFactor,
  useSignedInDevices,
  useSignIn,
  useSignInMethods,
  useSignInWithIdToken,
  useSignOutDevice,
  useSignOutOtherDevices,
  useSignUp,
  useSubscription,
  useSubscriptionManagement,
  useTurnOffTwoFactor,
  useVerifyTwoFactor,
} = capshug;
