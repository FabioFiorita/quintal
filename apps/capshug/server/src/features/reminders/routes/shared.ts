import type { Context } from "hono";
import type { DevicesContext, PreferencesContext } from "../domain.ts";
import type { CapshugEnv } from "../../../http/routes.ts";

export function devicesContext({
  env: { reminders, now },
  var: { accountId },
}: Context<CapshugEnv>): DevicesContext {
  return { reminders, accountId, now };
}

export function preferencesContext({
  env: { reminders, medicines, now },
  var: { accountId },
}: Context<CapshugEnv>): PreferencesContext {
  return { reminders, store: medicines, accountId, now, newId: () => crypto.randomUUID() };
}
