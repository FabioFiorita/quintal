import type { Context } from "hono";
import type { AccountEnv, ListsDependencies } from "../../lists/routes/shared.ts";
import type { ImportsContext, ImportStore } from "../domain.ts";

export interface ImportsDependencies {
  imports: ImportStore;
}

export type ImportsBindings = ListsDependencies & ImportsDependencies;

export function importsContext({
  env: { imports, limits, now },
  var: { accountId },
}: Context<AccountEnv<ImportsBindings>>): ImportsContext {
  return { store: imports, accountId, limits, now, newId: () => crypto.randomUUID() };
}
