import type { Context } from "hono";
import { signedInAccount } from "@quintal/api/server";
import { ListsError } from "../../lists/domain.ts";
import type { ListsEnv } from "../../lists/routes/shared.ts";
import type { ImportsContext, ImportStore } from "../domain.ts";

export interface ImportsDependencies {
  imports: ImportStore;
}

export type ImportsEnv = { Bindings: ListsEnv["Bindings"] & ImportsDependencies };

export async function importsContext(context: Context<ImportsEnv>): Promise<ImportsContext> {
  const { imports, limits, now } = context.env;
  const accountId = await signedInAccount(
    context.env,
    context.req.raw,
    (code) => new ListsError(code),
  );
  return { store: imports, accountId, limits, now, newId: () => crypto.randomUUID() };
}
