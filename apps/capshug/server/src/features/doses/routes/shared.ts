import { doseChangesSchema } from "@capshug/contracts";
import type { Context } from "hono";
import type { DosesContext } from "../domain.ts";
import { medicinesContext, type MedicinesEnv } from "../../medicines/routes/shared.ts";

export async function dosesContext(context: Context<MedicinesEnv>): Promise<DosesContext> {
  return { ...(await medicinesContext(context)), doses: context.env.doses };
}

export const doseChangesResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: doseChangesSchema } },
});
