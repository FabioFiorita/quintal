import {
  apiErrorSchema,
  doseWindows,
  limits,
  medicineSchema,
  newMedicineDefaults,
  scheduleErrorCodes,
  unitForForm,
  type ApiError,
  type ScheduleErrorCode,
} from "@capshug/contracts";
import { OpenAPIHono, z, type Hook } from "@hono/zod-openapi";
import type { Context } from "hono";
import { syncDoses, type DoseStore } from "../../doses/domain.ts";
import {
  MedicinesError,
  type MedicinesContext,
  type MedicinesErrorCode,
  type MedicineStore,
} from "../domain.ts";

export interface MedicinesDependencies {
  medicines: MedicineStore;
  doses: DoseStore;
  now: () => string;
  accountId: (request: Request) => Promise<string | null>;
  allowChange: (accountId: string) => Promise<boolean>;
}

export type MedicinesEnv = { Bindings: MedicinesDependencies };

export const medicineParams = z.object({ medicineId: z.uuid() });

const error = (description: string) => ({
  description,
  content: { "application/json": { schema: apiErrorSchema } },
});

export const errorResponses = {
  400: error(
    "The input is invalid, a schedule can't be followed (its stable code says why), or the first medicine needs the time zone",
  ),
  401: error("Not signed in"),
  404: error("The medicine or dose doesn't exist for this account"),
  409: error(
    "The fair-use limit was reached, an id is already used, the medicine or dose changed since the device saw it, or the medicine is paused, archived or finished",
  ),
  429: error("Too many changes in the last minute"),
};

export const medicineResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: medicineSchema } },
});

export const json = <Schema extends z.ZodType>(schema: Schema) => ({
  required: true,
  content: { "application/json": { schema } },
});

export const statusFor: Record<MedicinesErrorCode, 400 | 401 | 404 | 409 | 429> = {
  not_signed_in: 401,
  invalid_input: 400,
  too_many_changes: 429,
  time_zone_required: 400,
  medicine_not_found: 404,
  medicine_limit_reached: 409,
  medicine_changed: 409,
  medicine_archived: 409,
  id_taken: 409,
  course_end_needs_stock: 400,
  pause_end_passed: 400,
  medicine_paused: 409,
  medicine_finished: 409,
  medicine_not_as_needed: 409,
  dose_not_found: 404,
  dose_changed: 409,
  schedule_starts_after_course_end: 400,
};

function isScheduleErrorCode(message: string): message is ScheduleErrorCode {
  return (scheduleErrorCodes as readonly string[]).includes(message);
}

const invalidInput: Hook<unknown, MedicinesEnv, string, unknown> = (result, context) => {
  if (result.success) return;
  const code = result.error.issues.map(({ message }) => message).find(isScheduleErrorCode);
  return context.json({ error: code ?? "invalid_input" } satisfies ApiError, 400);
};

export function medicineRoutes() {
  return new OpenAPIHono<MedicinesEnv>({ defaultHook: invalidInput });
}

export async function medicinesContext(context: Context<MedicinesEnv>): Promise<MedicinesContext> {
  const { medicines, doses, now, accountId, allowChange } = context.env;
  const signedIn = await accountId(context.req.raw);
  if (!signedIn) throw new MedicinesError("not_signed_in");
  if (context.req.method !== "GET" && !(await allowChange(signedIn))) {
    throw new MedicinesError("too_many_changes");
  }
  const made: MedicinesContext = {
    store: medicines,
    rules: {
      limits: { medicinesPerAccount: limits.medicinesPerAccount },
      unitForForm,
      newMedicineDefaults,
      doseWindows,
    },
    accountId: signedIn,
    now,
    newId: () => crypto.randomUUID(),
    syncDoses: (medicineIds) => syncDoses({ ...made, doses }, medicineIds),
  };
  return made;
}
