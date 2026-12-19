import {
  catalogMedicinesSchema,
  catalogSearchSchema,
  achievementsSchema,
  alarmCoverageSchema,
  remindersStopAt,
  badgeTargets,
  basicMedicineLimit,
  type ChapterFact,
  courseEndSchema,
  createMedicineSchema,
  doseChangesSchema,
  deleteReopens,
  isRunningLow,
  runsOut,
  doseTiming,
  takeWindow,
  doseVerb,
  doseVersionsSchema,
  doseWindows,
  inListOrder,
  draftMedicinesSchema,
  editDoseSchema,
  editRefillSchema,
  historyQuerySchema,
  historySchema,
  legacyImportPayloadSchema,
  legacyImportResultSchema,
  legacyImportStatusSchema,
  limits,
  medicineActivitySchema,
  medicineSchema,
  medicineDraftsSchema,
  medicineInfoSchema,
  medicinesSchema,
  newMedicineDefaults,
  normalizeLegacyImport,
  pauseMedicineSchema,
  reportPdfQuerySchema,
  reportQuerySchema,
  reportSchema,
  rhythmSchema,
  rhythmChapterSchema,
  rhythmProfileSchema,
  rhythmMonthSchema,
  type ChapterMilestone,
  registerDeviceSchema,
  reminderPreferencesSchema,
  deviceSchema,
  devicesSchema,
  snoozeDosesSchema,
  stockMovementInputSchema,
  takeAsNeededSchema,
  takeDosesSchema,
  timeZoneSchema,
  todayQuerySchema,
  updateReminderPreferencesSchema,
  todaySchema,
  widgetSnapshotSchema,
  unitFits,
  unitForForm,
  updateMedicineSchema,
  type AlarmCoverage,
  type CourseEnd,
  type CreateMedicine,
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
} from "@capshug/contracts";
import {
  archiveMedicine,
  awardAchievements,
  awardReachedBadges,
  catalogSample,
  createDosesContext,
  followTimeZone,
  createLocalCatalog,
  createMedicine,
  deleteDoses,
  deleteMedicine,
  deleteRefill,
  editDose,
  editRefill,
  importLegacy,
  isMissedBy,
  legacyImportReceipt,
  listDevices,
  listMedicines,
  matchCatalog,
  MedicinesError,
  pauseMedicine,
  readAchievements,
  readHistory,
  readMedicineActivity,
  readMedicineInfo,
  suggestCatalogMedicines,
  readReport,
  readReportPdf,
  readMonth,
  readProfile,
  readRhythm,
  summarizeMonth,
  unlockChapters,
  unlockReachedChapters,
  writeChapter,
  writeMonth,
  type MonthSummary,
  readToday,
  readUpcoming,
  readWidgetMedicines,
  recordStock,
  localDateOf,
  registerDevice,
  reminderPreferences,
  removeDevice,
  reportAlarms,
  restoreMedicine,
  resumeMedicine,
  setCourseEnd,
  skipDoses,
  snoozeDoses,
  statusFor,
  takeAsNeeded,
  takeDoses,
  undoDoses,
  updateMedicine,
  updateReminderPreferences,
  type DoseChanges,
  type RhythmLanguage,
} from "@capshug/server/domain";
import { translator } from "@capshug/i18n";
import { localControls, stopIfAborted } from "@quintal/api/client/local";
import { localAccount } from "@quintal/auth/client/local";
import { localSubscription } from "@quintal/subscriptions/client/local";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError } from "../../../errors.ts";
import { capshugAccount } from "../../account/setup.ts";

import { fail, parse, checked } from "./local-validation.ts";
import { localDraftModel, localChapterModel } from "./local-models.ts";
import { inMemoryDatabase, localAccountId } from "./local-database.ts";

import type {
  DraftModelControls,
  ChapterModelControls,
  LocalCapshugClientOptions,
} from "./local-options.ts";

export type {
  DraftModelControls,
  ChapterModelControls,
  LocalCapshugClientOptions,
  CapshugClientSources,
} from "./local-options.ts";

type Operation = keyof CapshugClient;

async function refusing<Result>(work: () => Promise<Result>): Promise<Result> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof MedicinesError) fail(statusFor[error.code], error.code);
    throw error;
  }
}

export function createLocalCapshugClient(options: LocalCapshugClientOptions) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId();
  const controls = localControls<Operation>();
  const account = localAccount(
    options,
    { ...capshugAccount, origin: "http://capshug.local" },
    controls.runNext,
  );
  const createdAt = now();
  let planEndedAt: string | null = null;
  const subscription = localSubscription(options, {
    refused: (status, error) => new CapshugApiError(status, { error }),
    runNext: controls.runNext,
    requireAccount: () => account.requireAccount(),
  });
  const db = inMemoryDatabase(newId, isMissedBy);
  const devicesContext = { reminders: db.deviceStore, accountId: localAccountId, now };
  const drafts = localDraftModel(now);
  const writer = localChapterModel();
  const language = (): RhythmLanguage =>
    options.language?.().toLowerCase().startsWith("pt") ? "pt-BR" : "en";
  const catalog = createLocalCatalog(options.catalog ?? catalogSample);
  const context = createDosesContext({
    store: db.medicineStore,
    doses: db.doseStore,
    rules: {
      limits,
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
    },
    accountId: localAccountId,
    now,
    newId,
  });
  const achievementsContext = { ...context, achievements: db.achievementStore, badgeTargets };
  const preferencesContext = { ...context, reminders: db.preferenceStore };
  const importsContext = { ...context, imports: db.importStore };

  const rhythmContext = { ...context, rhythm: db.rhythmStore };

  async function awarding(changes: DoseChanges) {
    await awardAchievements(achievementsContext, changes);
    await unlockChapters(rhythmContext, changes);
    return changes;
  }

  const canTrack = () => subscription.active() || db.basicTracking();

  function requirePaidReport() {
    if (db.returning()) subscription.requireSubscription();
  }

  async function writeFacts(facts: ChapterFact[]) {
    requirePaidReport();
    return writer.write(facts);
  }

  async function begin(
    operation: Operation,
    access: "read" | "track" | "paid" | "archive" = "read",
  ) {
    await controls.runNext(operation);
    account.requireAccount();
    if (access === "read" || subscription.active()) return context;
    const allowed =
      access === "archive" ? db.returning() : access === "track" && db.basicTracking();
    if (!allowed) subscription.requireSubscription();
    return { ...context, medicineLimit: basicMedicineLimit };
  }

  return {
    newId,
    timeZone: () => options.timeZone?.() ?? "UTC",
    ...account.methods,
    ...subscription.methods,
    async deleteAccount() {
      await account.methods.deleteAccount();
      await db.medicineStore.deleteOwnedBy(localAccountId);
      db.forgetDevices();
      db.forgetAchievements();
      db.forgetImport();
    },
    alarmsOf: db.alarmsOf,
    lastEmail: account.lastEmail,
    anotherDevice: account.anotherDevice,
    openLink: account.openLink,
    requireAccount: () => account.requireAccount(),
    subscribe: subscription.subscribe,
    lapse: ({ hadPlan = true }: { hadPlan?: boolean } = {}) => {
      planEndedAt = hadPlan ? now() : null;
      subscription.lapse();
    },
    holdNext: controls.holdNext,
    failNext: controls.failNext,
    ai: drafts.controls,
    chapterModel: writer.controls,
    catalog,
    async listMedicines(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listMedicines");
      stopIfAborted(signal);
      return checked(medicinesSchema, await refusing(() => listMedicines(context)));
    },
    async medicineInfo(medicineId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("medicineInfo");
      stopIfAborted(signal);
      return checked(
        medicineInfoSchema,
        await refusing(() => readMedicineInfo(context, catalog.catalog, medicineId)),
      );
    },
    async catalogMedicines(name: string, signal?: AbortSignal, region?: string) {
      stopIfAborted(signal);
      await controls.runNext("catalogMedicines");
      const search = parse(catalogSearchSchema, { name, region });
      stopIfAborted(signal);
      return checked(
        catalogMedicinesSchema,
        await suggestCatalogMedicines(catalog.catalog, search.name, limits, search.region),
      );
    },
    async medicineActivity(medicineId: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("medicineActivity");
      stopIfAborted(signal);
      return checked(
        medicineActivitySchema,
        await refusing(() => readMedicineActivity(context, medicineId)),
      );
    },
    async createMedicine(input: CreateMedicine) {
      const access = await begin(
        "createMedicine",
        typeof input.stock === "number" ? "paid" : "track",
      );
      const parsed = parse(createMedicineSchema, input);
      const timeZone = options.timeZone?.() ?? "UTC";
      if (!timeZoneSchema.safeParse(timeZone).success) fail(400, "invalid_input");
      return checked(
        medicineSchema,
        await refusing(() => createMedicine(access, parsed, timeZone)),
      );
    },
    async draftMedicines(input: DraftMedicines) {
      await begin("draftMedicines", "paid");
      const source = parse(draftMedicinesSchema, input);
      const { drafts: read } = drafts.draft();
      return checked(medicineDraftsSchema, {
        drafts: await matchCatalog(catalog.catalog, read, source.region),
      });
    },
    async updateMedicine(medicineId: string, input: UpdateMedicine) {
      await begin("updateMedicine", "track");
      const changes = parse(updateMedicineSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => updateMedicine(context, medicineId, changes)),
      );
    },
    async deleteMedicine(medicineId: string) {
      await begin("deleteMedicine", "track");
      await refusing(() => deleteMedicine(context, medicineId));
    },
    async pauseMedicine(medicineId: string, input: PauseMedicine) {
      await begin("pauseMedicine", "track");
      const { until } = parse(pauseMedicineSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => pauseMedicine(context, medicineId, until)),
      );
    },
    async resumeMedicine(medicineId: string) {
      const access = await begin("resumeMedicine", "track");
      return checked(medicineSchema, await refusing(() => resumeMedicine(access, medicineId)));
    },
    async archiveMedicine(medicineId: string) {
      await begin("archiveMedicine", "archive");
      return checked(medicineSchema, await refusing(() => archiveMedicine(context, medicineId)));
    },
    async restoreMedicine(medicineId: string) {
      const access = await begin("restoreMedicine", "track");
      return checked(medicineSchema, await refusing(() => restoreMedicine(access, medicineId)));
    },
    async setCourseEnd(medicineId: string, input: CourseEnd) {
      await begin("setCourseEnd", "track");
      const end = parse(courseEndSchema, input);
      return checked(medicineSchema, await refusing(() => setCourseEnd(context, medicineId, end)));
    },
    async recordStock(medicineId: string, input: StockMovementInput) {
      await begin("recordStock", "paid");
      const movement = parse(stockMovementInputSchema, input);
      return checked(
        medicineSchema,
        await refusing(() => recordStock(context, medicineId, movement)),
      );
    },
    async day(date: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("day");
      const query = parse(todayQuerySchema, { date });
      const today = await refusing(() => readToday(context, query.date));
      const stopsAt = canTrack() ? null : remindersStopAt(planEndedAt ?? createdAt);
      return checked(todaySchema, {
        ...today,
        remindersStopOn: stopsAt === null ? null : localDateOf(stopsAt, today.timeZone ?? "UTC"),
        remindersStopAt: stopsAt,
        remindersStopReason:
          stopsAt === null ? null : planEndedAt === null ? "never_subscribed" : "plan_ended",
      });
    },
    async widgetSnapshot(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("widgetSnapshot");
      return checked(widgetSnapshotSchema, {
        ...(await refusing(() => readUpcoming(context))),
        medicines: await refusing(() => readWidgetMedicines(context)),
        subscriptionRequired: !canTrack(),
      });
    },
    async takeDoses(input: TakeDoses) {
      await begin("takeDoses", "track");
      const { doses, takenAt } = parse(takeDosesSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await takeDoses(context, doses, takenAt))),
      );
    },
    async skipDoses(input: DoseVersions) {
      await begin("skipDoses", "track");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => skipDoses(context, doses)));
    },
    async undoDoses(input: DoseVersions) {
      await begin("undoDoses", "track");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => undoDoses(context, doses)));
    },
    async snoozeDoses(input: SnoozeDoses) {
      await begin("snoozeDoses", "track");
      const { doses, minutes, snoozedAt } = parse(snoozeDosesSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(() => snoozeDoses(context, doses, minutes, snoozedAt)),
      );
    },
    async takeAsNeeded(medicineId: string, input: TakeAsNeeded) {
      await begin("takeAsNeeded", "track");
      const dose = parse(takeAsNeededSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await takeAsNeeded(context, medicineId, dose))),
      );
    },
    async history(date: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("history");
      const query = parse(historyQuerySchema, { date });
      return checked(historySchema, await refusing(() => readHistory(context, query.date)));
    },
    async editDose(doseId: string, input: EditDose) {
      await begin("editDose", "track");
      const edit = parse(editDoseSchema, input);
      return checked(
        doseChangesSchema,
        await refusing(async () => awarding(await editDose(context, doseId, edit))),
      );
    },
    async deleteDoses(input: DoseVersions) {
      await begin("deleteDoses", "track");
      const { doses } = parse(doseVersionsSchema, input);
      return checked(doseChangesSchema, await refusing(() => deleteDoses(context, doses)));
    },
    async editRefill(refillId: string, input: EditRefill) {
      await begin("editRefill", "paid");
      const changes = parse(editRefillSchema, input);
      return checked(medicineSchema, await refusing(() => editRefill(context, refillId, changes)));
    },
    async deleteRefill(refillId: string) {
      await begin("deleteRefill", "paid");
      return checked(medicineSchema, await refusing(() => deleteRefill(context, refillId)));
    },
    async report(query: ReportQuery, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("report");
      const parsed = parse(reportQuerySchema, query);
      return checked(reportSchema, await refusing(() => readReport(context, parsed)));
    },
    async reportPdf(query: ReportPdfQuery, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("reportPdf");
      requirePaidReport();
      const parsed = parse(reportPdfQuerySchema, query);
      const pdf = await refusing(() =>
        readReportPdf(context, parsed, (key, values) => translator(parsed.language)(key, values)),
      );
      return pdf.bytes;
    },
    async achievements(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("achievements");
      return checked(achievementsSchema, await readAchievements(achievementsContext));
    },
    async rhythm(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythm");
      return checked(rhythmSchema, await readRhythm(context));
    },
    async rhythmProfile(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythmProfile");
      return checked(rhythmProfileSchema, await readProfile(rhythmContext, language()));
    },
    async writeChapter(milestone: ChapterMilestone) {
      await begin("writeChapter");
      return checked(
        rhythmChapterSchema,
        await refusing(() => writeChapter(rhythmContext, milestone, language(), writeFacts)),
      );
    },
    async rhythmMonth(month: string, signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("rhythmMonth");
      return checked(
        rhythmMonthSchema,
        await refusing(() => readMonth(rhythmContext, month, language())),
      );
    },
    async writeMonth(month: string) {
      await begin("writeMonth");
      return checked(
        rhythmMonthSchema,
        await refusing(() => writeMonth(rhythmContext, month, language(), writeFacts)),
      );
    },
    async summarizeMonth(month: string) {
      const summary = await summarizeMonth(
        context,
        month,
        options.timeZone?.() ?? "UTC",
        await db.achievementStore.earned(localAccountId),
      );
      if (summary !== null) await db.rhythmStore.keepMonth(localAccountId, summary, now());
      return summary;
    },
    async legacyImportReceipt(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("legacyImportReceipt");
      const { receipt } = checked(legacyImportStatusSchema, {
        receipt: await legacyImportReceipt(importsContext),
      });
      return receipt;
    },
    async importLegacyData(input: LegacyImportPayload) {
      await begin("importLegacyData");
      const plan = normalizeLegacyImport(parse(legacyImportPayloadSchema, input));
      const result = await refusing(() => importLegacy(importsContext, plan));
      if (!result.alreadyImported) {
        await awardReachedBadges(achievementsContext, true);
        await unlockReachedChapters(rhythmContext);
      }
      return checked(legacyImportResultSchema, result);
    },
    async listDevices(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listDevices");
      return checked(devicesSchema, await listDevices(devicesContext));
    },
    async registerDevice(input: RegisterDevice) {
      await begin("registerDevice");
      const device = parse(registerDeviceSchema, input);
      return checked(deviceSchema, await refusing(() => registerDevice(devicesContext, device)));
    },
    async removeDevice(deviceId: string) {
      await begin("removeDevice");
      await removeDevice(devicesContext, deviceId);
    },
    async reportAlarmCoverage(deviceId: string, input: AlarmCoverage) {
      await begin("reportAlarmCoverage");
      const { doseIds } = parse(alarmCoverageSchema, input);
      await refusing(() => reportAlarms(devicesContext, deviceId, doseIds));
    },
    async reminderPreferences(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("reminderPreferences");
      return checked(reminderPreferencesSchema, await reminderPreferences(preferencesContext));
    },
    async updateReminderPreferences(input: UpdateReminderPreferences) {
      await begin("updateReminderPreferences");
      const changes = parse(updateReminderPreferencesSchema, input);
      const timeZone = options.timeZone?.() ?? "UTC";
      if (!timeZoneSchema.safeParse(timeZone).success) fail(400, "invalid_input");
      return checked(
        reminderPreferencesSchema,
        await refusing(() => updateReminderPreferences(preferencesContext, changes, timeZone)),
      );
    },
    async followTimeZone(input: PersonTimeZone) {
      await begin("followTimeZone");
      const { timeZone } = parse(personTimeZoneSchema, input);
      return checked(personTimeZoneSchema, await refusing(() => followTimeZone(context, timeZone)));
    },
  } satisfies CapshugClient & {
    holdNext(operation: Operation): () => void;
    failNext(operation: Operation, error: Error): void;
    ai: DraftModelControls;
    chapterModel: ChapterModelControls;
    summarizeMonth(month: string): Promise<MonthSummary | null>;
    catalog: { unreachable: boolean };
    requireAccount(): unknown;
    lastEmail: typeof account.lastEmail;
    anotherDevice: typeof account.anotherDevice;
    openLink: (link: string) => Promise<void>;
    subscribe(): void;
    lapse(): void;
    alarmsOf(deviceId: string): string[];
  };
}

export type LocalCapshugClient = ReturnType<typeof createLocalCapshugClient>;
