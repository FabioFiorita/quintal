import {
  achievementsSchema,
  apiErrorSchema,
  catalogMedicinesSchema,
  deviceSchema,
  devicesSchema,
  doseChangesSchema,
  historySchema,
  legacyImportResultSchema,
  legacyImportStatusSchema,
  medicineActivitySchema,
  medicineDraftsSchema,
  medicineInfoSchema,
  medicineSchema,
  medicinesSchema,
  reminderPreferencesSchema,
  reportSchema,
  rhythmSchema,
  rhythmChapterSchema,
  rhythmProfileSchema,
  rhythmMonthSchema,
  type ChapterMilestone,
  timeZoneHeader,
  todaySchema,
  widgetSnapshotSchema,
  type CourseEnd,
  type CreateMedicine,
  type AlarmCoverage,
  type DoseVersions,
  type DraftMedicines,
  type EditDose,
  type EditRefill,
  type LegacyImportPayload,
  type PauseMedicine,
  type RegisterDevice,
  type ReportPdfQuery,
  type ReportQuery,
  type SnoozeDoses,
  type StockMovementInput,
  type TakeAsNeeded,
  type TakeDoses,
  type UpdateMedicine,
  type UpdateReminderPreferences,
  personTimeZoneSchema,
  type PersonTimeZone,
  peopleSchema,
  personSchema,
  type CreatePerson,
  type UpdatePerson,
} from "@capshug/contracts";
import type { CapshugApp } from "@capshug/server";
import { responseReader } from "@quintal/api/client";
import { accountFetch, httpAccount, type SessionStore } from "@quintal/auth/client";
import { subscriptionManagementSchema, subscriptionSchema } from "@quintal/subscriptions/contracts";
import { hc } from "hono/client";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError, CapshugContractError } from "../../../errors.ts";
import { capshugAccount } from "../../account/setup.ts";

const { read, empty } = responseReader({
  errorSchema: apiErrorSchema,
  refused: (status, body) => new CapshugApiError(status, body),
  malformed: (status, cause) => new CapshugContractError(status, cause),
});

export interface CapshugClientOptions {
  readonly fetch?: typeof fetch;
  readonly session?: SessionStore;
  readonly appOrigin?: string;
  readonly deviceId?: () => Promise<string>;
  readonly userAgent?: string;
  readonly language: string;
  readonly newId: () => string;
  readonly timeZone: () => string;
}

export function createCapshugClient(baseUrl: string, options: CapshugClientOptions): CapshugClient {
  const request = accountFetch({
    fetch: options.fetch,
    session: options.session,
    appOrigin: options.appOrigin,
    deviceId: options.deviceId,
    userAgent: options.userAgent,
    language: options.language,
  });
  const api = hc<CapshugApp>(baseUrl, { fetch: request }).api;
  const { medicines, doses, subscription, devices } = api;
  const device = devices[":deviceId"];
  const medicine = medicines[":medicineId"];
  const person = api.people[":personId"];
  const refill = api.refills[":refillId"];
  const param = (medicineId: string) => ({ param: { medicineId } });
  return {
    ...httpAccount({ baseUrl, fetch: request, session: options.session, product: capshugAccount }),
    newId: options.newId,
    timeZone: options.timeZone,
    async subscription(signal?: AbortSignal) {
      return read(await subscription.$get(undefined, { init: { signal } }), subscriptionSchema);
    },
    async subscriptionManagement(signal?: AbortSignal) {
      return read(
        await subscription.management.$get(undefined, { init: { signal } }),
        subscriptionManagementSchema,
      );
    },
    async people(signal?: AbortSignal) {
      return read(await api.people.$get(undefined, { init: { signal } }), peopleSchema);
    },
    async createPerson(input: CreatePerson) {
      return read(
        await api.people.$post({ json: input, header: { [timeZoneHeader]: options.timeZone() } }),
        personSchema,
      );
    },
    async updatePerson(personId: string, input: UpdatePerson) {
      return read(await person.$patch({ param: { personId }, json: input }), personSchema);
    },
    async deletePerson(personId: string) {
      await empty(await person.$delete({ param: { personId } }));
    },
    async listMedicines(signal?: AbortSignal) {
      return read(await medicines.$get(undefined, { init: { signal } }), medicinesSchema);
    },
    async medicineInfo(medicineId: string, signal?: AbortSignal) {
      return read(
        await medicine.info.$get(param(medicineId), { init: { signal } }),
        medicineInfoSchema,
      );
    },
    async catalogMedicines(name: string, signal?: AbortSignal, region?: string) {
      return read(
        await api.catalog.medicines.$get({ query: { name, region } }, { init: { signal } }),
        catalogMedicinesSchema,
      );
    },
    async medicineActivity(medicineId: string, signal?: AbortSignal) {
      return read(
        await medicine.activity.$get(param(medicineId), { init: { signal } }),
        medicineActivitySchema,
      );
    },
    async createMedicine(input: CreateMedicine) {
      return read(
        await medicines.$post({ json: input, header: { [timeZoneHeader]: options.timeZone() } }),
        medicineSchema,
      );
    },
    async draftMedicines(input: DraftMedicines) {
      return read(await medicines.drafts.$post({ json: input }), medicineDraftsSchema);
    },
    async updateMedicine(medicineId: string, input: UpdateMedicine) {
      return read(await medicine.$patch({ ...param(medicineId), json: input }), medicineSchema);
    },
    async deleteMedicine(medicineId: string) {
      await empty(await medicine.$delete(param(medicineId)));
    },
    async pauseMedicine(medicineId: string, input: PauseMedicine) {
      return read(
        await medicine.pause.$post({ ...param(medicineId), json: input }),
        medicineSchema,
      );
    },
    async resumeMedicine(medicineId: string) {
      return read(await medicine.resume.$post(param(medicineId)), medicineSchema);
    },
    async archiveMedicine(medicineId: string) {
      return read(await medicine.archive.$post(param(medicineId)), medicineSchema);
    },
    async restoreMedicine(medicineId: string) {
      return read(await medicine.restore.$post(param(medicineId)), medicineSchema);
    },
    async setCourseEnd(medicineId: string, input: CourseEnd) {
      return read(
        await medicine["course-end"].$put({ ...param(medicineId), json: input }),
        medicineSchema,
      );
    },
    async recordStock(medicineId: string, input: StockMovementInput) {
      return read(
        await medicine.stock.$post({ ...param(medicineId), json: input }),
        medicineSchema,
      );
    },
    async day(date: string, signal?: AbortSignal) {
      return read(await api.today.$get({ query: { date } }, { init: { signal } }), todaySchema);
    },
    async widgetSnapshot(signal?: AbortSignal) {
      return read(
        await api.widgets.snapshot.$get(undefined, { init: { signal } }),
        widgetSnapshotSchema,
      );
    },
    async takeDoses(input: TakeDoses) {
      return read(await doses.take.$post({ json: input }), doseChangesSchema);
    },
    async skipDoses(input: DoseVersions) {
      return read(await doses.skip.$post({ json: input }), doseChangesSchema);
    },
    async undoDoses(input: DoseVersions) {
      return read(await doses.undo.$post({ json: input }), doseChangesSchema);
    },
    async snoozeDoses(input: SnoozeDoses) {
      return read(await doses.snooze.$post({ json: input }), doseChangesSchema);
    },
    async takeAsNeeded(medicineId: string, input: TakeAsNeeded) {
      return read(
        await medicine.doses.$post({ ...param(medicineId), json: input }),
        doseChangesSchema,
      );
    },
    async history(date: string, signal?: AbortSignal, personId?: string) {
      return read(
        await api.history.$get({ query: { date, personId } }, { init: { signal } }),
        historySchema,
      );
    },
    async editDose(doseId: string, input: EditDose) {
      return read(
        await doses[":doseId"].$patch({ param: { doseId }, json: input }),
        doseChangesSchema,
      );
    },
    async deleteDoses(input: DoseVersions) {
      return read(await doses.delete.$post({ json: input }), doseChangesSchema);
    },
    async editRefill(refillId: string, input: EditRefill) {
      return read(await refill.$patch({ param: { refillId }, json: input }), medicineSchema);
    },
    async deleteRefill(refillId: string) {
      return read(await refill.$delete({ param: { refillId } }), medicineSchema);
    },
    async report(query: ReportQuery, signal?: AbortSignal) {
      return read(await api.reports.$get({ query }, { init: { signal } }), reportSchema);
    },
    async reportPdf(query: ReportPdfQuery, signal?: AbortSignal) {
      const response = await api.reports.pdf.$get({ query }, { init: { signal } });
      await empty(response);
      const type = response.headers.get("content-type");
      if (type !== "application/pdf") {
        throw new CapshugContractError(response.status, new Error(`Expected a PDF, got ${type}`));
      }
      return new Uint8Array(await response.arrayBuffer());
    },
    async achievements(signal?: AbortSignal) {
      return read(await api.achievements.$get(undefined, { init: { signal } }), achievementsSchema);
    },
    async rhythm(signal?: AbortSignal, personId?: string) {
      return read(
        await api.rhythm.$get({ query: { personId } }, { init: { signal } }),
        rhythmSchema,
      );
    },
    async rhythmProfile(signal?: AbortSignal) {
      return read(
        await api.rhythm.profile.$get(undefined, { init: { signal } }),
        rhythmProfileSchema,
      );
    },
    async writeChapter(milestone: ChapterMilestone) {
      return read(
        await api.rhythm.chapters[":milestone"].sentences.$post({
          param: { milestone: String(milestone) },
        }),
        rhythmChapterSchema,
      );
    },
    async rhythmMonth(month: string, signal?: AbortSignal) {
      return read(
        await api.rhythm.months[":month"].$get({ param: { month } }, { init: { signal } }),
        rhythmMonthSchema,
      );
    },
    async writeMonth(month: string) {
      return read(
        await api.rhythm.months[":month"].sentences.$post({ param: { month } }),
        rhythmMonthSchema,
      );
    },
    async legacyImportReceipt(signal?: AbortSignal) {
      const { receipt } = await read(
        await api.imports.legacy.$get(undefined, { init: { signal } }),
        legacyImportStatusSchema,
      );
      return receipt;
    },
    async importLegacyData(input: LegacyImportPayload) {
      return read(await api.imports.legacy.$post({ json: input }), legacyImportResultSchema);
    },
    async listDevices(signal?: AbortSignal) {
      return read(await devices.$get(undefined, { init: { signal } }), devicesSchema);
    },
    async registerDevice(input: RegisterDevice) {
      return read(await devices.$post({ json: input }), deviceSchema);
    },
    async removeDevice(deviceId: string) {
      await empty(await device.$delete({ param: { deviceId } }));
    },
    async reportAlarmCoverage(deviceId: string, input: AlarmCoverage) {
      await empty(await device.alarms.$put({ param: { deviceId }, json: input }));
    },
    async reminderPreferences(signal?: AbortSignal) {
      return read(
        await api.reminders.preferences.$get(undefined, { init: { signal } }),
        reminderPreferencesSchema,
      );
    },
    async updateReminderPreferences(input: UpdateReminderPreferences) {
      return read(
        await api.reminders.preferences.$patch({
          json: input,
          header: { [timeZoneHeader]: options.timeZone() },
        }),
        reminderPreferencesSchema,
      );
    },
    async followTimeZone(input: PersonTimeZone) {
      return read(await api["time-zone"].$put({ json: input }), personTimeZoneSchema);
    },
  };
}
