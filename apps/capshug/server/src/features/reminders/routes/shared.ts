import type { Context } from "hono";
import type { DevicesContext } from "../domain.ts";
import { signedInAccess, type MedicinesEnv } from "../../medicines/routes/shared.ts";

export async function devicesContext(context: Context<MedicinesEnv>): Promise<DevicesContext> {
  const accountId = await signedInAccess(context, "read");
  return { reminders: context.env.reminders, accountId, now: context.env.now };
}
