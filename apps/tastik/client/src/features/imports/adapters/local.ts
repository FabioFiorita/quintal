import {
  eligibleV4Import,
  normalizeV4Import,
  v4ActiveListsSchema,
  v4ImportPayloadSchema,
  v4ImportReceiptSchema,
  v4ImportResultSchema,
} from "@tastik/contracts";
import {
  importV4,
  v4ImportReceipt,
  type ImportsContext,
  type ListsContext,
} from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import { TastikApiError } from "../../../product.ts";
import { checked, parse } from "../../lists/adapters/local-answers.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";
import { localImportStore } from "./local-store.ts";

export function localV4Import({
  world,
  limits,
  now,
  newId,
  answer,
}: LocalSession): Pick<
  TastikClient,
  "v4ImportReceipt" | "v4ActiveLists" | "setV4ActiveLists" | "importV4Data"
> {
  const store = localImportStore(world.tables);

  function importsContext({ accountId }: ListsContext): ImportsContext {
    return { store, accountId, limits, now, newId };
  }

  return {
    v4ImportReceipt: (signal) =>
      answer(
        "v4ImportReceipt",
        async (context) =>
          checked(v4ImportReceiptSchema.nullable(), await v4ImportReceipt(importsContext(context))),
        signal,
      ),
    v4ActiveLists: (signal) =>
      answer(
        "v4ActiveLists",
        async ({ accountId }) => {
          if (!eligibleV4Import(await store.receipt(accountId))) return null;
          return checked(v4ActiveListsSchema, { listIds: await store.activeLists(accountId) });
        },
        signal,
      ),
    async setV4ActiveLists(input) {
      const { listIds } = parse(v4ActiveListsSchema, input);
      return answer("setV4ActiveLists", async ({ accountId }) => {
        if (!eligibleV4Import(await store.receipt(accountId)))
          throw new TastikApiError(402, { error: "subscription_required" });
        if (!(await store.setActiveLists(accountId, listIds)))
          throw new TastikApiError(400, { error: "invalid_input" });
        return checked(v4ActiveListsSchema, { listIds });
      });
    },
    async importV4Data(input) {
      const plan = normalizeV4Import(parse(v4ImportPayloadSchema, input));
      return answer("importV4Data", async (context) =>
        checked(v4ImportResultSchema, await importV4(importsContext(context), plan)),
      );
    },
  };
}
