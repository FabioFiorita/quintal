import type { ServerErrorReporting } from "@quintal/integrations/server";
import {
  apiErrorSchema,
  limits,
  scheduleErrorCodes,
  timeZoneHeader,
  timeZoneSchema,
  type ApiErrorCode,
} from "@capshug/contracts";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import { defineMiddleware } from "hono/handler";
import type { AiContext } from "@quintal/ai/server";
import {
  errorAnswers,
  guardedRoutes,
  requireAccount,
  validatedRoutes,
  type AccountVariables,
} from "@quintal/api/server";
import {
  isSubscribed,
  subscriptionsContext,
  type SubscriptionsDependencies,
} from "@quintal/subscriptions/server";
import type { MedicineCatalog } from "../integrations/catalog/catalog.pure.ts";
import type { PushSender } from "@quintal/integrations/server/push";
import type { AchievementStore } from "../features/achievements/domain.ts";
import type { ImportStore } from "../features/imports/domain.ts";
import {
  createDosesContext,
  type DoseStore,
  type DosesContext,
} from "../features/medicines/doses/domain.ts";
import type { ReminderStore } from "../features/reminders/domain.ts";
import type { RhythmStore } from "../features/rhythm/domain.ts";
import type { MedicineStore } from "../features/medicines/domain.ts";
import { medicineLimitFor, type MedicinesAccess, type PlanContext } from "./plans.pure.ts";

export interface CapshugDependencies extends SubscriptionsDependencies {
  medicines: MedicineStore;
  doses: DoseStore;
  reminders: ReminderStore;
  achievements: AchievementStore;
  rhythm: RhythmStore;
  imports: ImportStore;
  push: PushSender;
  waitUntil: (work: Promise<unknown>) => void;
  catalog: MedicineCatalog;
  allowSearch: (request: Request) => Promise<boolean>;
  now: () => string;
  ai: AiContext;
  reporting: ServerErrorReporting;
}

export type CapshugEnv = {
  Bindings: CapshugDependencies;
  Variables: AccountVariables & { medicines: DosesContext };
};

export const phoneTimeZone = z.object({
  [timeZoneHeader]: timeZoneSchema
    .optional()
    .describe(
      "The phone's time zone. Required before the account's first medicine, to set up the person it belongs to.",
    ),
});

export const errors = errorAnswers(apiErrorSchema, {
  400: "The input is invalid, a schedule can't be followed (its stable code says why), a dose can't take the asked status, or the first medicine needs the time zone",
  401: "Not signed in",
  402: "The account has no active subscription",
  404: "The person, medicine, dose, refill or device doesn't exist for this account",
  409: "The fair-use limit was reached, an id is already used, the medicine or dose changed since the device saw it, or the medicine is paused, archived or finished",
  429: "Too many changes in the last minute",
  503: "The subscription couldn't be checked; try again",
});

export function planContext(env: CapshugDependencies, accountId: string): PlanContext {
  return {
    accountId,
    imports: env.imports,
    medicines: env.medicines,
    isSubscribed: (id) => isSubscribed(subscriptionsContext(env), id),
  };
}

export async function medicinesContext(
  { env, var: { accountId } }: Context<CapshugEnv>,
  access: MedicinesAccess,
): Promise<DosesContext> {
  const medicineLimit = await medicineLimitFor(planContext(env, accountId), access);
  return createDosesContext({
    store: env.medicines,
    doses: env.doses,
    limits,
    accountId,
    ...(medicineLimit === undefined ? {} : { medicineLimit }),
    now: env.now,
    newId: () => crypto.randomUUID(),
  });
}

function openMedicines(access: MedicinesAccess) {
  return defineMiddleware<CapshugEnv>(async (context, next) => {
    context.set("medicines", await medicinesContext(context, access));
    await next();
  });
}

export function capshugRoutes(access: MedicinesAccess) {
  return guardedRoutes(validatedRoutes<CapshugEnv, ApiErrorCode>(scheduleErrorCodes), [
    requireAccount(),
    openMedicines(access),
  ]);
}
