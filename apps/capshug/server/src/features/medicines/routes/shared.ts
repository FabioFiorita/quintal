import {
  apiErrorSchema,
  doseTiming,
  doseWindows,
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
import { createDosesContext, type DoseStore, type DosesContext } from "../../doses/domain.ts";
import { MedicinesError, type MedicineStore } from "../domain.ts";

export interface MedicinesDependencies extends SignedInDependencies {
  medicines: MedicineStore;
  doses: DoseStore;
  now: () => string;
  ai: AiContext;
}

export type MedicinesEnv = { Bindings: MedicinesDependencies };

export const medicineParams = z.object({ medicineId: z.uuid() });
export const refillParams = z.object({ refillId: z.uuid() });

export const errorResponses = describeErrors(apiErrorSchema, {
  400: "The input is invalid, a schedule can't be followed (its stable code says why), a dose can't take the asked status, or the first medicine needs the time zone",
  401: "Not signed in",
  404: "The medicine, dose or refill doesn't exist for this account",
  409: "The fair-use limit was reached, an id is already used, the medicine or dose changed since the device saw it, or the medicine is paused, archived or finished",
  429: "Too many changes in the last minute",
});

export const medicineResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: medicineSchema } },
});

export function medicineRoutes() {
  return validatedRoutes<MedicinesEnv, ApiErrorCode>(scheduleErrorCodes);
}

export async function medicinesContext(context: Context<MedicinesEnv>): Promise<DosesContext> {
  const { medicines, doses, now } = context.env;
  const signedIn = await signedInAccount(
    context.env,
    context.req.raw,
    (code) => new MedicinesError(code),
  );
  return createDosesContext({
    store: medicines,
    doses,
    rules: {
      limits: { medicinesPerAccount: limits.medicinesPerAccount },
      unitFits,
      unitForForm,
      newMedicineDefaults,
      doseWindows,
      doseTiming,
    },
    accountId: signedIn,
    now,
    newId: () => crypto.randomUUID(),
  });
}
