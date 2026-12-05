import { type Badge } from "@capshug/contracts";
import type { Context } from "hono";
import { medicinesContext, type MedicinesEnv } from "../../medicines/routes/shared.ts";
import type { ImportsContext } from "../domain.ts";

export async function importsContext(
  context: Context<MedicinesEnv>,
): Promise<ImportsContext<Badge>> {
  return { ...(await medicinesContext(context, "read")), imports: context.env.imports };
}
