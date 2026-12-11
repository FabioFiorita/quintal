import type { ServerErrorReporting } from "@quintal/integrations/server";
import {
  apiErrorSchema,
  type Badge,
  deleteReopens,
  isRunningLow,
  runsOut,
  doseTiming,
  doseVerb,
  doseWindows,
  inListOrder,
  limits,
  medicineSchema,
  newMedicineDefaults,
  scheduleErrorCodes,
  unitFits,
  unitForForm,
  type ApiErrorCode,
} from "@capshug/contracts";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { AiContext } from "@quintal/ai/server";
import {
  describeErrors,
  signedInAccount,
  validatedRoutes,
  type SignedInDependencies,
} from "@quintal/api/server";
import {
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

export interface MedicinesDependencies extends SubscriptionsDependencies, SignedInDependencies {
  medicines: MedicineStore;
  doses: DoseStore;
  reminders: ReminderStore;
  achievements: AchievementStore<Badge>;
  rhythm: RhythmStore;
  imports: ImportStore<Badge>;
  push: PushSender;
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

export async function medicinesContext(
  context: Context<MedicinesEnv>,
  access: MedicinesAccess,
): Promise<DosesContext> {
  const { medicines, doses, now } = context.env;
  const signedIn = await signedInAccess(context, access);
  return createDosesContext({
    store: medicines,
    doses,
    rules: {
      limits: {
        medicinesPerAccount: limits.medicinesPerAccount,
        recentActivity: limits.recentActivity,
      },
      unitFits,
      unitForForm,
      newMedicineDefaults,
      doseWindows,
      doseTiming,
      deleteReopens,
      inListOrder,
      isRunningLow,
      runsOut,
      doseVerb,
    },
    accountId: signedIn,
    now,
    newId: () => crypto.randomUUID(),
  });
}
