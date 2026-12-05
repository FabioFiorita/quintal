import type { Context } from "hono";
import type { DevicesContext, PreferencesContext } from "../domain.ts";
import { signedInAccess, type MedicinesEnv } from "../../medicines/routes/shared.ts";

export async function devicesContext(context: Context<MedicinesEnv>): Promise<DevicesContext> {
  const accountId = await signedInAccess(context, "read");
  return { reminders: context.env.reminders, accountId, now: context.env.now };
}

export async function preferencesContext(
  context: Context<MedicinesEnv>,
): Promise<PreferencesContext> {
  const accountId = await signedInAccess(context, "read");
  return {
    reminders: context.env.reminders,
    store: context.env.medicines,
    accountId,
    now: context.env.now,
    newId: () => crypto.randomUUID(),
  };
}
