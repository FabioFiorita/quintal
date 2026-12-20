import type { Context } from "hono";
import type { DevicesContext, PreferencesContext } from "../domain.ts";
import type { MedicinesEnv } from "../../medicines/routes/shared.ts";

export function devicesContext({
  env: { reminders, now },
  var: { accountId },
}: Context<MedicinesEnv>): DevicesContext {
  return { reminders, accountId, now };
}

export function preferencesContext({
  env: { reminders, medicines, now },
  var: { accountId },
}: Context<MedicinesEnv>): PreferencesContext {
  return { reminders, store: medicines, accountId, now, newId: () => crypto.randomUUID() };
}
