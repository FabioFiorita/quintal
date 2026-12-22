import type { ServerErrorReporting } from "@quintal/integrations/server";
import {
  apiErrorSchema,
  basicMedicineLimit,
  hasBasicTracking,
  hasImportedMedicines,
  limits,
  type Badge,
  medicineSchema,
  scheduleErrorCodes,
  type ApiErrorCode,
} from "@capshug/contracts";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { defineMiddleware } from "hono/handler";
import type { AiContext } from "@quintal/ai/server";
import {
  describeErrors,
  guardedRoutes,
  requireAccount,
  validatedRoutes,
  type AccountRefusal,
  type AccountVariables,
  requestTask,
} from "@quintal/api/server";
import {
  SubscriptionsError,
  requireSubscription,
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "@quintal/subscriptions/server";
import type { MedicineCatalog } from "../../../integrations/catalog/catalog.pure.ts";
import type { PushSender } from "../../../integrations/push/messages.ts";
import type { AchievementStore } from "../../achievements/domain.ts";
import type { ImportStore } from "../../imports/domain.ts";
import { createDosesContext, type DoseStore, type DosesContext } from "../../doses/domain.ts";
import type { ReminderStore } from "../../reminders/domain.ts";
import { clearReminders } from "../../reminders/push.ts";
import type { RhythmStore } from "../../rhythm/domain.ts";
import { MedicinesError, type MedicineState, type MedicineStore } from "../domain.ts";
import { medicineRules } from "../rules.ts";

export interface MedicinesDependencies extends SubscriptionsDependencies {
  medicines: MedicineStore;
  doses: DoseStore;
  reminders: ReminderStore;
  achievements: AchievementStore<Badge>;
  rhythm: RhythmStore<Badge>;
  imports: ImportStore<Badge>;
  push: PushSender;
  waitUntil: (work: Promise<unknown>) => void;
  catalog: MedicineCatalog;
  allowSearch: (request: Request) => Promise<boolean>;
  now: () => string;
  ai: AiContext;
  reporting: ServerErrorReporting;
}

export type MedicinesEnv = {
  Bindings: MedicinesDependencies;
  Variables: AccountVariables & { medicines: DosesContext };
};

export const medicineParams = z.object({ medicineId: z.uuid() });
export const refillParams = z.object({ refillId: z.uuid() });

export const errorResponses = describeErrors(apiErrorSchema, {
  400: "The input is invalid, a schedule can't be followed (its stable code says why), a dose can't take the asked status, or the first medicine needs the time zone",
  401: "Not signed in",
  402: "The account has no active subscription",
  404: "The person, medicine, dose, refill or device doesn't exist for this account",
  409: "The fair-use limit was reached, an id is already used, the medicine or dose changed since the device saw it, or the medicine is paused, archived or finished",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export const medicineResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: medicineSchema } },
});

export async function requireGenerationAccess(env: MedicinesDependencies, accountId: string) {
  if (hasImportedMedicines(await env.imports.receipt(accountId))) {
    await requireSubscription(subscriptionsContext(env), accountId);
  }
}

async function trackingLimit(
  env: MedicinesDependencies,
  accountId: string,
  access: "track" | "archive" | "add",
) {
  const receipt = await env.imports.receipt(accountId);
  if (hasImportedMedicines(receipt)) {
    if (access === "archive") return;
    if (
      access === "track" &&
      hasBasicTracking(receipt, await env.medicines.countMedicines(accountId, "nonArchived"))
    )
      return;
    if (access === "add") {
      try {
        await requireSubscription(subscriptionsContext(env), accountId);
        return;
      } catch (error) {
        if (error instanceof SubscriptionsError && error.code === "subscription_required")
          return basicMedicineLimit;
        throw error;
      }
    }
  }
  await requireSubscription(subscriptionsContext(env), accountId);
}

export type MedicinesAccess = "read" | "change" | "track" | "archive" | "add" | "generate";

export async function medicinesContext(
  { env, var: { accountId } }: Context<MedicinesEnv>,
  access: MedicinesAccess,
): Promise<DosesContext> {
  if (access === "change") await requireSubscription(subscriptionsContext(env), accountId);
  if (access === "generate") await requireGenerationAccess(env, accountId);
  const medicineLimit =
    access === "track" || access === "archive" || access === "add"
      ? await trackingLimit(env, accountId, access)
      : undefined;
  return createDosesContext({
    store: env.medicines,
    doses: env.doses,
    rules: medicineRules,
    accountId,
    ...(medicineLimit === undefined ? {} : { medicineLimit }),
    now: env.now,
    newId: () => crypto.randomUUID(),
  });
}

const refuse = (code: AccountRefusal) => new MedicinesError(code);

function openMedicines(access: MedicinesAccess) {
  return defineMiddleware<MedicinesEnv>(async (context, next) => {
    context.set("medicines", await medicinesContext(context, access));
    await next();
  });
}

export function medicineRoutes(access: MedicinesAccess) {
  return guardedRoutes(validatedRoutes<MedicinesEnv, ApiErrorCode>(scheduleErrorCodes), [
    requireAccount(refuse),
    openMedicines(access),
  ]);
}

async function alarmsAhead(states: Promise<MedicineState[]>, now: string) {
  return (await states)
    .filter(({ medicine }) => medicine.alert === "alarm")
    .flatMap(({ medicine, doses }) =>
      doses
        .filter(
          ({ status, source, dueAt }) =>
            status === "pending" && source === "schedule" && dueAt > now,
        )
        .map(({ id, dueAt }) => ({ id, dueAt, rings: `${dueAt} ${medicine.personId}` })),
    )
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export async function changeAlarms<Result>(
  context: Context<MedicinesEnv>,
  medicineId: string,
  change: (medicines: DosesContext) => Promise<Result>,
) {
  const { store, accountId } = context.var.medicines;
  return changeAlarmsOf(
    context,
    async (since) => {
      const state = await store.medicine(accountId, medicineId, since);
      return state ? [state] : [];
    },
    change,
  );
}

export async function changeAlarmsOf<Result>(
  context: Context<MedicinesEnv>,
  affected: (since: string) => Promise<MedicineState[]>,
  change: (medicines: DosesContext) => Promise<Result>,
) {
  const {
    env,
    var: { medicines },
  } = context;
  const now = medicines.now();
  const before = await alarmsAhead(affected(now), now);
  const result = await change(medicines);
  if (before.length > 0) env.waitUntil(clearEndedAlarms());
  return result;

  async function clearEndedAlarms() {
    const kept = new Map(
      (await alarmsAhead(affected(now), now)).map(({ id, rings }) => [id, rings]),
    );
    const ended = before.filter(({ id, rings }) => kept.get(id) !== rings).map(({ id }) => id);
    await clearReminders(env, medicines.accountId, ended.slice(0, limits.dosesPerAction), now, {
      where: "request",
      task: requestTask(context),
    });
  }
}
