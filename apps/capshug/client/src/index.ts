export type { CapshugClient } from "./client.ts";
export {
  CapshugApiError,
  CapshugContractError,
  CapshugOfflineError,
  endsSession,
} from "./errors.ts";
export { CapshugClientProvider, useCapshugClient, useNewId } from "./provider.ts";
export { purchasesUserId, type PurchasesUserId } from "@quintal/subscriptions/client";
export {
  refreshSubscriptionMutationOptions,
  subscriptionManagementQueryOptions,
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
export { changesSending, useEditConflict, useIsOffline } from "@quintal/api/client";
export {
  archiveMedicineMutationOptions,
  restoreMedicineMutationOptions,
  useArchiveMedicine,
  useRestoreMedicine,
} from "./features/medicines/archive-medicine.ts";
export {
  setCourseEndMutationOptions,
  useSetCourseEnd,
  type SetCourseEndVariables,
} from "./features/medicines/course-end.ts";
export {
  createMedicineMutationOptions,
  useCreateMedicine,
} from "./features/medicines/create-medicine.ts";
export {
  draftMedicinesMutationOptions,
  useDraftMedicines,
} from "./features/drafts/draft-medicines.ts";
export {
  deleteMedicineMutationOptions,
  useDeleteMedicine,
} from "./features/medicines/delete-medicine.ts";
export {
  medicineActivityKey,
  medicineChange,
  medicineInfoKey,
  medicinesKey,
  refreshAfterChangesElsewhere,
} from "./features/medicines/keys.ts";
export {
  medicineActivityQueryOptions,
  useMedicineActivity,
} from "./features/medicines/medicine-activity.ts";
export {
  catalogMedicinesQueryOptions,
  useCatalogMedicines,
} from "./features/medicines/catalog-medicines.ts";
export { medicineInfoQueryOptions, useMedicineInfo } from "./features/medicines/medicine-info.ts";
export {
  medicinesQueryOptions,
  useMedicine,
  useMedicines,
} from "./features/medicines/medicines.ts";
export {
  pauseMedicineMutationOptions,
  resumeMedicineMutationOptions,
  usePauseMedicine,
  useResumeMedicine,
  type PauseMedicineVariables,
} from "./features/medicines/pause-medicine.ts";
export {
  recordStockMutationOptions,
  useRecordStock,
  type RecordStockVariables,
} from "./features/medicines/record-stock.ts";
export {
  updateMedicineMutationOptions,
  useUpdateMedicine,
  type UpdateMedicineVariables,
} from "./features/medicines/update-medicine.ts";
export { dayQueryOptions, useDay } from "./features/doses/day.ts";
export {
  followTimeZoneMutationOptions,
  phoneTimeZoneToFollow,
  timeZoneChange,
  useFollowTimeZone,
} from "./features/time-zone/follow-time-zone.ts";
export { dayKey, doseChange } from "./features/doses/keys.ts";
export { isDoseTaken, takenDoseTimings } from "./features/doses/dose-taken.ts";
export { addedMedicineVia } from "./features/medicines/medicine-added.ts";
export {
  firstMedicineOnDevice,
  madeFirstMedicineQueryOptions,
  makeSavedFirstMedicine,
  type FirstMedicineOnDevice,
} from "./features/medicines/first-medicine.ts";
export { skipDosesMutationOptions, useSkipDoses } from "./features/doses/skip-doses.ts";
export {
  takeAsNeededMutationOptions,
  useTakeAsNeeded,
  type TakeAsNeededVariables,
} from "./features/doses/take-as-needed.ts";
export { useDosesWaiting } from "./features/doses/waiting.ts";
export {
  takeDosesMutationOptions,
  useTakeDoses,
  type TakeDosesVariables,
} from "./features/doses/take-doses.ts";
export { snoozeDosesMutationOptions, useSnoozeDoses } from "./features/doses/snooze-doses.ts";
export { undoDosesMutationOptions, useUndoDoses } from "./features/doses/undo-doses.ts";
export { devicesQueryOptions, useDevices } from "./features/reminders/devices.ts";
export { devicesKey, reminderPreferencesKey } from "./features/reminders/keys.ts";
export {
  reminderPreferencesQueryOptions,
  useReminderPreferences,
} from "./features/reminders/reminder-preferences.ts";
export {
  updateReminderPreferencesMutationOptions,
  useUpdateReminderPreferences,
} from "./features/reminders/update-reminder-preferences.ts";
export {
  registerDeviceMutationOptions,
  useRegisterDevice,
} from "./features/reminders/register-device.ts";
export {
  removeDeviceMutationOptions,
  useRemoveDevice,
} from "./features/reminders/remove-device.ts";
export {
  reportAlarmCoverageMutationOptions,
  useReportAlarmCoverage,
  type ReportAlarmCoverageVariables,
} from "./features/reminders/report-alarm-coverage.ts";
export { deleteDosesMutationOptions, useDeleteDoses } from "./features/history/delete-doses.ts";
export { deleteRefillMutationOptions, useDeleteRefill } from "./features/history/delete-refill.ts";
export {
  editDoseMutationOptions,
  useEditDose,
  type EditDoseVariables,
} from "./features/history/edit-dose.ts";
export {
  editRefillMutationOptions,
  useEditRefill,
  type EditRefillVariables,
} from "./features/history/edit-refill.ts";
export { historyQueryOptions, useHistory } from "./features/history/history.ts";
export { historyKey } from "./features/history/keys.ts";
export {
  reportKey,
  reportsKey,
  rhythmKey,
  rhythmMonthKey,
  rhythmProfileKey,
} from "./features/reports/keys.ts";
export {
  rhythmMonthQueryOptions,
  useRhythmMonth,
  useWriteMonth,
  writeMonthMutationOptions,
  writeMonthSentences,
  type WriteMonthVariables,
} from "./features/reports/months.ts";
export {
  rhythmProfileQueryOptions,
  useRhythmProfile,
  useWriteChapter,
  writeChapterMutationOptions,
  writeChapterSentences,
  type WriteChapterVariables,
} from "./features/reports/chapters.ts";
export { rhythmQueryOptions, useRhythm } from "./features/reports/rhythm.ts";
export { reportQueryOptions, useReport } from "./features/reports/report.ts";
export { reportPdfMutationOptions, useReportPdf } from "./features/reports/report-pdf.ts";
export { achievementsKey } from "./features/achievements/keys.ts";
export { achievementsQueryOptions, useAchievements } from "./features/achievements/achievements.ts";
export {
  importLegacyDataMutationOptions,
  useImportLegacyData,
} from "./features/imports/import-legacy-data.ts";
export { legacyImportKey } from "./features/imports/keys.ts";
export {
  legacyImportReceiptQueryOptions,
  useLegacyImportReceipt,
} from "./features/imports/legacy-import-receipt.ts";
export { changeNameMutationOptions, useChangeName } from "./features/account/change-name.ts";
export {
  changePasswordMutationOptions,
  useChangePassword,
} from "./features/account/change-password.ts";
export {
  deleteAccountMutationOptions,
  useDeleteAccount,
} from "./features/account/delete-account.ts";
export { useRequestPasswordReset, useResetPassword } from "./features/account/password-reset.ts";
export {
  resendVerificationMutationOptions,
  useResendVerification,
} from "./features/account/resend-verification.ts";
export { sessionQueryOptions, useSession } from "./features/account/session.ts";
export { signInMutationOptions, useSignIn } from "./features/account/sign-in.ts";
export {
  addSignInMethodMutationOptions,
  signInMethodsQueryOptions,
  useAddSignInMethod,
  useSignInMethods,
} from "./features/account/sign-in-methods.ts";
export {
  signInWithIdTokenMutationOptions,
  useSignInWithIdToken,
} from "./features/account/social-sign-in.ts";
export {
  useSignOutDevice,
  useSignOutOtherDevices,
  useSignedInDevices,
} from "./features/account/signed-in-devices.ts";
export { signOutMutationOptions, useSignOut } from "./features/account/sign-out.ts";
export { signUpMutationOptions, useSignUp } from "./features/account/sign-up.ts";
export {
  useConfirmTwoFactor,
  useSetUpTwoFactor,
  useTurnOffTwoFactor,
  useVerifyTwoFactor,
} from "./features/account/two-factor.ts";
