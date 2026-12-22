import {
  badgeTargets,
  basicMedicineLimit,
  catalogMedicinesSchema,
  catalogSearchSchema,
  courseEndSchema,
  createMedicineSchema,
  deleteReopens,
  doseTiming,
  doseVerb,
  doseWindows,
  editRefillSchema,
  inListOrder,
  isRunningLow,
  limits,
  medicineActivitySchema,
  medicineInfoSchema,
  medicineSchema,
  medicinesSchema,
  newMedicineDefaults,
  pauseMedicineSchema,
  remindersStopAt,
  runsOut,
  stockMovementInputSchema,
  takeWindow,
  timeZoneSchema,
  unitFits,
  unitForForm,
  updateMedicineSchema,
  type ChapterFact,
  type CourseEnd,
  type CreateMedicine,
  type EditRefill,
  type PauseMedicine,
  type StockMovementInput,
  type UpdateMedicine,
} from "@capshug/contracts";
import {
  archiveMedicine,
  awardAchievements,
  catalogSample,
  createDosesContext,
  createLocalCatalog,
  createMedicine,
  deleteMedicine,
  deleteRefill,
  editRefill,
  isMissedBy,
  listMedicines,
  MedicinesError,
  pauseMedicine,
  readMedicineActivity,
  readMedicineInfo,
  recordStock,
  restoreMedicine,
  resumeMedicine,
  setCourseEnd,
  statusFor,
  suggestCatalogMedicines,
  unlockChapters,
  updateMedicine,
  type DoseChanges,
  type MonthSummary,
  type RhythmLanguage,
} from "@capshug/server/domain";
import { localControls, stopIfAborted } from "@quintal/api/client/local";
import { localAccount } from "@quintal/auth/client/local";
import { localSubscription } from "@quintal/subscriptions/client/local";
import type { CapshugClient } from "../../../client.ts";
import { CapshugApiError } from "../../../errors.ts";
import { capshugAccount } from "../../account/setup.ts";
import { localDoses } from "../../doses/adapters/local.ts";
import { localDrafts } from "../../drafts/adapters/local.ts";
import { localImports } from "../../imports/adapters/local.ts";
import { localPeople } from "../../people/adapters/local.ts";
import { localReminders } from "../../reminders/adapters/local.ts";
import { localReports } from "../../reports/adapters/local.ts";
import { inMemoryDatabase } from "./local-database.ts";
import { localChapterModel, localDraftModel } from "./local-models.ts";
import type {
  ChapterModelControls,
  DraftModelControls,
  LocalCapshugClientOptions,
} from "./local-options.ts";
import { localAccountId } from "./local-tables.ts";
import { checked, fail, parse } from "./local-validation.ts";

export type {
  CapshugClientSources,
  ChapterModelControls,
  DraftModelControls,
  LocalCapshugClientOptions,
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

function localSession(options: LocalCapshugClientOptions) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId();
  const timeZone = () => options.timeZone?.() ?? "UTC";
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
    account,
    achievementsContext,
    awarding,
    begin,
    canTrack,
    catalog,
    context,
    controls,
    db,
    devicesContext,
    deviceTimeZone: () => parse(timeZoneSchema, timeZone()),
    drafts,
    importsContext,
    language,
    lapse: ({ hadPlan = true }: { hadPlan?: boolean } = {}) => {
      planEndedAt = hadPlan ? now() : null;
      subscription.lapse();
    },
    newId,
    now,
    preferencesContext,
    refusing,
    reminderStop: () => {
      if (canTrack()) return null;
      const at = remindersStopAt(planEndedAt ?? createdAt);
      const reason = planEndedAt === null ? "never_subscribed" : "plan_ended";
      return { at, reason } as const;
    },
    requirePaidReport,
    rhythmContext,
    subscription,
    timeZone,
    writeFacts,
    writer,
  };
}

export type LocalSession = ReturnType<typeof localSession>;

function localMedicines({ begin, catalog, context, controls, deviceTimeZone }: LocalSession) {
  return {
    async listMedicines(signal?: AbortSignal) {
      stopIfAborted(signal);
      await begin("listMedicines");
      stopIfAborted(signal);
      return checked(medicinesSchema, await refusing(() => listMedicines(context)));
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
      const timeZone = deviceTimeZone();
      return checked(
        medicineSchema,
        await refusing(() => createMedicine(access, parsed, timeZone)),
      );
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
    async editRefill(refillId: string, input: EditRefill) {
      await begin("editRefill", "paid");
      const changes = parse(editRefillSchema, input);
      return checked(medicineSchema, await refusing(() => editRefill(context, refillId, changes)));
    },
    async deleteRefill(refillId: string) {
      await begin("deleteRefill", "paid");
      return checked(medicineSchema, await refusing(() => deleteRefill(context, refillId)));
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
  };
}

export function createLocalCapshugClient(options: LocalCapshugClientOptions) {
  const session = localSession(options);
  const { account, controls, db, subscription } = session;

  return {
    newId: session.newId,
    timeZone: session.timeZone,
    ...account.methods,
    ...subscription.methods,
    ...localPeople(session),
    ...localMedicines(session),
    ...localDrafts(session),
    ...localDoses(session),
    ...localReports(session),
    ...localImports(session),
    ...localReminders(session),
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
    lapse: session.lapse,
    holdNext: controls.holdNext,
    failNext: controls.failNext,
    ai: session.drafts.controls,
    chapterModel: session.writer.controls,
    catalog: session.catalog,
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
