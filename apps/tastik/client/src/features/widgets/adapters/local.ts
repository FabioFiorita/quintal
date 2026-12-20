import {
  newListPreferences,
  widgetLimits,
  widgetList,
  widgetSnapshotSchema,
} from "@tastik/contracts";
import { readWidgetLists } from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import { checked } from "../../lists/adapters/local-answers.ts";
import { freeEditAllowed } from "../../lists/adapters/local-free-edit.ts";
import { planEnded } from "../../lists/adapters/local-world.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";

export function localWidgets({
  world,
  store,
  answer,
}: LocalSession): Pick<TastikClient, "widgetSnapshot"> {
  const { tables } = world;
  return {
    widgetSnapshot: (signal) =>
      answer(
        "widgetSnapshot",
        async ({ accountId }) => {
          const lists = await readWidgetLists({
            accountId,
            recentLists: () => store.recentLists(accountId, widgetLimits.lists),
            planEnded: async (id) => planEnded(world, id),
            freeLists: async () =>
              tables.lists
                .map(({ id }) => id)
                .filter((listId) =>
                  freeEditAllowed(tables, { accountId, listId, reducing: false }),
                ),
          });
          return checked(widgetSnapshotSchema, {
            lists: lists.map(({ list, items, preferences, readOnly }) =>
              widgetList(list, items, preferences ?? newListPreferences, readOnly),
            ),
          });
        },
        signal,
      ),
  };
}
