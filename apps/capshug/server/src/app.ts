import { OpenAPIHono } from "@hono/zod-openapi";
import { appleAppIds, openToOldVersions } from "@capshug/contracts";
import capshugAppVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import type { AppVersionFile } from "@quintal/api/contracts";
import { apiDocument, serverApp } from "@quintal/server";
import { wording } from "@capshug/i18n";
import { resetPasswordPage, resetPasswordRoute, type AuthDependencies } from "@quintal/auth/server";
import { listAchievementsRoute } from "./features/achievements/routes/list-achievements.ts";
import { deleteDosesRoute } from "./features/medicines/routes/delete-doses.ts";
import { editDoseRoute } from "./features/medicines/routes/edit-dose.ts";
import { readHistoryRoute } from "./features/medicines/routes/read-history.ts";
import { readTodayRoute } from "./features/medicines/routes/read-today.ts";
import { readWidgetSnapshotRoute } from "./features/widgets/routes/read-snapshot.ts";
import { skipDosesRoute } from "./features/medicines/routes/skip-doses.ts";
import { snoozeDosesRoute } from "./features/medicines/routes/snooze-doses.ts";
import { takeAsNeededRoute } from "./features/medicines/routes/take-as-needed.ts";
import { takeDosesRoute } from "./features/medicines/routes/take-doses.ts";
import { undoDosesRoute } from "./features/medicines/routes/undo-doses.ts";
import { getLegacyImportRoute } from "./features/imports/routes/get-legacy-import.ts";
import { importLegacyRoute } from "./features/imports/routes/import-legacy.ts";
import { archiveMedicineRoute } from "./features/medicines/routes/archive-medicine.ts";
import { createMedicineRoute } from "./features/medicines/routes/create-medicine.ts";
import { deleteMedicineRoute } from "./features/medicines/routes/delete-medicine.ts";
import { draftMedicinesRoute } from "./features/medicines/routes/draft-medicines.ts";
import { deleteRefillRoute } from "./features/medicines/routes/delete-refill.ts";
import { editRefillRoute } from "./features/medicines/routes/edit-refill.ts";
import { listMedicinesRoute } from "./features/medicines/routes/list-medicines.ts";
import { pauseMedicineRoute } from "./features/medicines/routes/pause-medicine.ts";
import { readMedicineActivityRoute } from "./features/medicines/routes/read-medicine-activity.ts";
import { readMedicineInfoRoute } from "./features/medicines/routes/read-medicine-info.ts";
import { recordStockRoute } from "./features/medicines/routes/record-stock.ts";
import { restoreMedicineRoute } from "./features/medicines/routes/restore-medicine.ts";
import { resumeMedicineRoute } from "./features/medicines/routes/resume-medicine.ts";
import { setCourseEndRoute } from "./features/medicines/routes/set-course-end.ts";
import { suggestCatalogMedicinesRoute } from "./features/medicines/routes/suggest-catalog-medicines.ts";
import type { CapshugDependencies } from "./http/routes.ts";
import { updateMedicineRoute } from "./features/medicines/routes/update-medicine.ts";
import { createPersonRoute } from "./features/medicines/routes/create-person.ts";
import { deletePersonRoute } from "./features/medicines/routes/delete-person.ts";
import { listPeopleRoute } from "./features/medicines/routes/list-people.ts";
import { updatePersonRoute } from "./features/medicines/routes/update-person.ts";
import { getReminderPreferencesRoute } from "./features/reminders/routes/get-reminder-preferences.ts";
import { listDevicesRoute } from "./features/reminders/routes/list-devices.ts";
import { registerDeviceRoute } from "./features/reminders/routes/register-device.ts";
import { removeDeviceRoute } from "./features/reminders/routes/remove-device.ts";
import { reportAlarmsRoute } from "./features/reminders/routes/report-alarms.ts";
import { updateReminderPreferencesRoute } from "./features/reminders/routes/update-reminder-preferences.ts";
import { followTimeZoneRoute } from "./features/medicines/routes/follow-time-zone.ts";
import { getReportPdfRoute } from "./features/reports/routes/get-report-pdf.ts";
import { getReportRoute } from "./features/reports/routes/get-report.ts";
import { getRhythmRoute } from "./features/rhythm/routes/get-rhythm.ts";
import { getRhythmProfileRoute } from "./features/rhythm/routes/get-profile.ts";
import { writeChapterRoute } from "./features/rhythm/routes/write-chapter.ts";
import { getRhythmMonthRoute } from "./features/rhythm/routes/get-month.ts";
import { writeMonthRoute } from "./features/rhythm/routes/write-month.ts";
import { capshug } from "./product.ts";

export function createApp({
  appVersion = capshugAppVersion,
}: { appVersion?: AppVersionFile } = {}) {
  const site = new OpenAPIHono<{ Bindings: CapshugDependencies & AuthDependencies }>().route(
    "/",
    resetPasswordRoute(resetPasswordPage({ ...capshug, wording })),
  );
  return serverApp(site, {
    appVersion,
    phoneApp: { appIds: appleAppIds },
    openToOldVersions,
  })
    .route("/", listPeopleRoute)
    .route("/", createPersonRoute)
    .route("/", updatePersonRoute)
    .route("/", deletePersonRoute)
    .route("/", listMedicinesRoute)
    .route("/", readMedicineInfoRoute)
    .route("/", suggestCatalogMedicinesRoute)
    .route("/", readMedicineActivityRoute)
    .route("/", createMedicineRoute)
    .route("/", draftMedicinesRoute)
    .route("/", updateMedicineRoute)
    .route("/", deleteMedicineRoute)
    .route("/", pauseMedicineRoute)
    .route("/", resumeMedicineRoute)
    .route("/", archiveMedicineRoute)
    .route("/", restoreMedicineRoute)
    .route("/", setCourseEndRoute)
    .route("/", recordStockRoute)
    .route("/", editRefillRoute)
    .route("/", deleteRefillRoute)
    .route("/", readTodayRoute)
    .route("/", readWidgetSnapshotRoute)
    .route("/", takeDosesRoute)
    .route("/", skipDosesRoute)
    .route("/", snoozeDosesRoute)
    .route("/", undoDosesRoute)
    .route("/", takeAsNeededRoute)
    .route("/", readHistoryRoute)
    .route("/", editDoseRoute)
    .route("/", deleteDosesRoute)
    .route("/", listDevicesRoute)
    .route("/", registerDeviceRoute)
    .route("/", removeDeviceRoute)
    .route("/", reportAlarmsRoute)
    .route("/", getReminderPreferencesRoute)
    .route("/", updateReminderPreferencesRoute)
    .route("/", followTimeZoneRoute)
    .route("/", getReportRoute)
    .route("/", getReportPdfRoute)
    .route("/", getRhythmRoute)
    .route("/", getRhythmProfileRoute)
    .route("/", writeChapterRoute)
    .route("/", getRhythmMonthRoute)
    .route("/", writeMonthRoute)
    .route("/", listAchievementsRoute)
    .route("/", getLegacyImportRoute)
    .route("/", importLegacyRoute);
}

export const openApiDocument = () => apiDocument(createApp(), "Capshug API");
