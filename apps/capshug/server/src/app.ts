import { reportRequestError } from "@quintal/integrations/server";
import { OpenAPIHono } from "@hono/zod-openapi";
import { cors } from "hono/cors";
import { appleAppIds, capshugRecoveryPaths, type ApiError } from "@capshug/contracts";
import capshugAppVersion from "@capshug/contracts/app-version.json" with { type: "json" };
import { AiError, aiErrorBody, aiErrorStatus } from "@quintal/ai/server";
import type { AppVersionFile } from "@quintal/api/contracts";
import { healthRoute, requestTask, requireAppVersion } from "@quintal/api/server";
import { tokenSessionHeader, twoFactorCookieHeader } from "@quintal/auth/contracts";
import {
  appleAppSiteAssociationRoute,
  authRoute,
  resetPasswordRoute,
  type AuthDependencies,
} from "@quintal/auth/server";
import {
  getSubscriptionManagementRoute,
  getSubscriptionRoute,
  revenueCatWebhookRoute,
  revenueCatWebhookPath,
  SubscriptionsError,
  subscriptionStatus,
} from "@quintal/subscriptions/server";
import { capshugResetPassword } from "./features/accounts/email.ts";
import { listAchievementsRoute } from "./features/achievements/routes/list-achievements.ts";
import { deleteDosesRoute } from "./features/doses/routes/delete-doses.ts";
import { editDoseRoute } from "./features/doses/routes/edit-dose.ts";
import { readHistoryRoute } from "./features/doses/routes/read-history.ts";
import { readTodayRoute } from "./features/doses/routes/read-today.ts";
import { readWidgetSnapshotRoute } from "./features/widgets/routes/read-snapshot.ts";
import { skipDosesRoute } from "./features/doses/routes/skip-doses.ts";
import { snoozeDosesRoute } from "./features/doses/routes/snooze-doses.ts";
import { takeAsNeededRoute } from "./features/doses/routes/take-as-needed.ts";
import { takeDosesRoute } from "./features/doses/routes/take-doses.ts";
import { undoDosesRoute } from "./features/doses/routes/undo-doses.ts";
import { getLegacyImportRoute } from "./features/imports/routes/get-legacy-import.ts";
import { importLegacyRoute } from "./features/imports/routes/import-legacy.ts";
import { MedicinesError, statusFor } from "./features/medicines/domain.ts";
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
import type { MedicinesDependencies } from "./features/medicines/routes/shared.ts";
import { updateMedicineRoute } from "./features/medicines/routes/update-medicine.ts";
import { createPersonRoute } from "./features/people/routes/create-person.ts";
import { deletePersonRoute } from "./features/people/routes/delete-person.ts";
import { listPeopleRoute } from "./features/people/routes/list-people.ts";
import { updatePersonRoute } from "./features/people/routes/update-person.ts";
import { getReminderPreferencesRoute } from "./features/reminders/routes/get-reminder-preferences.ts";
import { listDevicesRoute } from "./features/reminders/routes/list-devices.ts";
import { registerDeviceRoute } from "./features/reminders/routes/register-device.ts";
import { removeDeviceRoute } from "./features/reminders/routes/remove-device.ts";
import { reportAlarmsRoute } from "./features/reminders/routes/report-alarms.ts";
import { updateReminderPreferencesRoute } from "./features/reminders/routes/update-reminder-preferences.ts";
import { followTimeZoneRoute } from "./features/time-zone/routes/follow-time-zone.ts";
import { getReportPdfRoute } from "./features/reports/routes/get-report-pdf.ts";
import { getReportRoute } from "./features/reports/routes/get-report.ts";
import { getRhythmRoute } from "./features/rhythm/routes/get-rhythm.ts";
import { getRhythmProfileRoute } from "./features/rhythm/routes/get-profile.ts";
import { writeChapterRoute } from "./features/rhythm/routes/write-chapter.ts";
import { getRhythmMonthRoute } from "./features/rhythm/routes/get-month.ts";
import { writeMonthRoute } from "./features/rhythm/routes/write-month.ts";

export function createApp({
  appVersion = capshugAppVersion,
}: { appVersion?: AppVersionFile } = {}) {
  const site = new OpenAPIHono<{ Bindings: MedicinesDependencies & AuthDependencies }>()
    .route("/", appleAppSiteAssociationRoute({ appIds: appleAppIds }))
    .route("/", resetPasswordRoute(capshugResetPassword));
  const app = site.basePath("/api");
  app.use(
    cors({
      origin: [],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowHeaders: ["authorization", "content-type", tokenSessionHeader, twoFactorCookieHeader],
      exposeHeaders: ["set-auth-token", twoFactorCookieHeader],
      maxAge: 600,
    }),
  );
  app.use(
    requireAppVersion(appVersion, { open: [...capshugRecoveryPaths, revenueCatWebhookPath] }),
  );
  return app
    .onError((error, context) => {
      if (error instanceof MedicinesError) {
        return context.json({ error: error.code } satisfies ApiError, statusFor[error.code]);
      }
      if (error instanceof SubscriptionsError) {
        return context.json(
          { error: error.code } satisfies ApiError,
          subscriptionStatus[error.code],
        );
      }
      if (error instanceof AiError) {
        if (error.code === "ai_failed") {
          reportRequestError(context.env.reporting, requestTask(context), error);
        }
        return context.json(aiErrorBody(error) satisfies ApiError, aiErrorStatus[error.code]);
      }
      reportRequestError(context.env.reporting, requestTask(context), error);
      throw error;
    })
    .route("/", healthRoute(appVersion.version))
    .route("/", authRoute)
    .route("/", revenueCatWebhookRoute)
    .route("/", getSubscriptionRoute)
    .route("/", getSubscriptionManagementRoute)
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

export function openApiDocument() {
  return createApp().getOpenAPI31Document({
    openapi: "3.1.0",
    info: { title: "Capshug API", version: "1.0.0" },
  });
}
