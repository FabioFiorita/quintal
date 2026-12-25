import {
  basicMedicineLimit,
  catalogMedicinesSchema,
  catalogSearchSchema,
  courseEndSchema,
  createMedicineSchema,
  editRefillSchema,
  limits,
  medicineActivitySchema,
  medicineInfoSchema,
  medicineSchema,
  medicinesSchema,
  pauseMedicineSchema,
  remindersStopAt,
  stockMovementInputSchema,
  timeZoneSchema,
  updateMedicineSchema,
  type ChapterFact,
  type CourseEnd,
  type CreateMedicine,
  type DoseChanges,
  type EditRefill,
  type PauseMedicine,
  type StockMovementInput,
  type UpdateMedicine,
} from "@capshug/contracts";
import { localeFrom } from "@quintal/i18n/locales";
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
  pauseMedicine,
  readMedicineActivity,
  readMedicineInfo,
  recordStock,
  restoreMedicine,
  resumeMedicine,
  setCourseEnd,
  suggestCatalogMedicines,
  unlockChapters,
  updateMedicine,
} from "@capshug/server/domain";
import { stopIfAborted } from "@quintal/api/client/local";
import { localSession } from "@quintal/subscriptions/client/local";
import type { CapshugClient } from "../../../client.ts";
import { capshug } from "../../../product.ts";
import { localDoses } from "../../doses/adapters/local.ts";
import { localDrafts } from "../../drafts/adapters/local.ts";
import { localImports } from "../../imports/adapters/local.ts";
import { localPeople } from "../../people/adapters/local.ts";
import { localReminders } from "../../reminders/adapters/local.ts";
import { localReports } from "../../reports/adapters/local.ts";
import { inMemoryDatabase } from "./local-database.ts";
import { localChapterModel, localDraftModel } from "./local-models.ts";
import type { LocalCapshugClientOptions } from "./local-options.ts";
import { localAccountId } from "./local-tables.ts";
import { checked, parse, refusing } from "./local-answers.ts";

export type {
  CapshugClientSources,
  ChapterModelControls,
  DraftModelControls,
  LocalCapshugClientOptions,
} from "./local-options.ts";

type Operation = keyof CapshugClient;

function capshugSession(options: LocalCapshugClientOptions) {
  const now = () => options.now?.() ?? new Date().toISOString();
  const newId = () => options.newId();
  const timeZone = () => options.timeZone?.() ?? "UTC";
  const session = localSession<Operation>(capshug, options);
  const { account, subscription, runNext } = session;
  const createdAt = now();
  let planEndedAt: string | null = null;
  const db = inMemoryDatabase(newId, isMissedBy);
  const devicesContext = { reminders: db.deviceStore, accountId: localAccountId, now };
  const drafts = localDraftModel(now);
  const writer = localChapterModel();
  const language = () => localeFrom(options.language?.());
  const catalog = createLocalCatalog(options.catalog ?? catalogSample);
  const context = createDosesContext({
    store: db.medicineStore,
    doses: db.doseStore,
    limits,
    accountId: localAccountId,
    now,
    newId,
  });
  const achievementsContext = { ...context, achievements: db.achievementStore };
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
    await runNext(operation);
    account.requireAccount();
    if (access === "read" || subscription.active()) return context;
    const allowed =
      access === "archive" ? db.returning() : access === "track" && db.basicTracking();
    if (!allowed) subscription.requireSubscription();
    return { ...context, medicineLimit: basicMedicineLimit };
  }

  return {
    ...session,
    achievementsContext,
    awarding,
    begin,
    canTrack,
    catalog,
    context,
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
    reminderStop: () => {
      if (canTrack()) return null;
      const at = remindersStopAt(planEndedAt ?? createdAt);
      const reason = planEndedAt === null ? "never_subscribed" : "plan_ended";
      return { at, reason } as const;
    },
    requirePaidReport,
    rhythmContext,
    timeZone,
    writeFacts,
    writer,
  };
}

export type LocalSession = ReturnType<typeof capshugSession>;

function localMedicines({ begin, catalog, context, deviceTimeZone, runNext }: LocalSession) {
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
      await runNext("catalogMedicines");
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
  const session = capshugSession(options);
  const { account, db } = session;

  return {
    newId: session.newId,
    timeZone: session.timeZone,
    ...session.methods,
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
    ...session.controls,
    requireAccount: () => account.requireAccount(),
    lapse: session.lapse,
    ai: session.drafts.controls,
    chapterModel: session.writer.controls,
    catalog: session.catalog,
  } satisfies CapshugClient & Record<string, unknown>;
}

export type LocalCapshugClient = ReturnType<typeof createLocalCapshugClient>;
