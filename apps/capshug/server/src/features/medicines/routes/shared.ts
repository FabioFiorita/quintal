import type { ServerErrorReporting } from "@quintal/integrations/server";
import {
  apiErrorSchema,
  basicMedicineLimit,
  hasBasicTracking,
  hasImportedMedicines,
  type Badge,
  medicineSchema,
  scheduleErrorCodes,
  type ApiErrorCode,
} from "@capshug/contracts";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { AiContext } from "@quintal/ai/server";
import { describeErrors, signedInAccount, validatedRoutes } from "@quintal/api/server";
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
import type { RhythmStore } from "../../rhythm/domain.ts";
import { MedicinesError, type MedicineStore } from "../domain.ts";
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

export type MedicinesEnv = { Bindings: MedicinesDependencies };

export const medicineParams = z.object({ medicineId: z.uuid() });
export const refillParams = z.object({ refillId: z.uuid() });

export const errorResponses = describeErrors(apiErrorSchema, {
  400: "The input is invalid, a schedule can't be followed (its stable code says why), a dose can't take the asked status, or the first medicine needs the time zone",
  401: "Not signed in",
  402: "The account has no active subscription",
  404: "The medicine, dose, refill or device doesn't exist for this account",
  409: "The fair-use limit was reached, an id is already used, the medicine or dose changed since the device saw it, or the medicine is paused, archived or finished",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export const medicineResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: medicineSchema } },
});

export function medicineRoutes() {
  return validatedRoutes<MedicinesEnv, ApiErrorCode>(scheduleErrorCodes);
}

export type MedicinesAccess = "read" | "change";

export async function signedInAccess(context: Context<MedicinesEnv>, access: MedicinesAccess) {
  const accountId = await signedInAccount(
    context.env,
    context.req.raw,
    (code) => new MedicinesError(code),
  );
  if (access === "change") await requireSubscription(subscriptionsContext(context.env), accountId);
  return accountId;
}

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

export async function medicinesContext(
  context: Context<MedicinesEnv>,
  access: MedicinesAccess | "track" | "archive" | "add" | "generate",
): Promise<DosesContext> {
  const { medicines, doses, now } = context.env;
  const signedIn = await signedInAccess(context, access === "change" ? "change" : "read");
  if (access === "generate") await requireGenerationAccess(context.env, signedIn);
  const medicineLimit =
    access === "track" || access === "archive" || access === "add"
      ? await trackingLimit(context.env, signedIn, access)
      : undefined;
  return createDosesContext({
    store: medicines,
    doses,
    rules: medicineRules,
    accountId: signedIn,
    ...(medicineLimit === undefined ? {} : { medicineLimit }),
    now,
    newId: () => crypto.randomUUID(),
  });
}
