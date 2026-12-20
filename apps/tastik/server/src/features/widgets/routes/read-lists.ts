import { createRoute } from "@hono/zod-openapi";
import {
  confirmedLapsed,
  SubscriptionsError,
  subscriptionsContext,
} from "@quintal/subscriptions/server";
import {
  newListPreferences,
  widgetLimits,
  widgetList,
  widgetSnapshotSchema,
} from "@tastik/contracts";
import { importsContext, type ImportsBindings } from "../../imports/routes/shared.ts";
import type { ListStore } from "../../lists/domain.ts";
import { accountRoutes, errorResponses } from "../../lists/routes/shared.ts";
import { readWidgetLists } from "../domain.ts";

const route = createRoute({
  method: "get",
  path: "/widgets/lists",
  responses: {
    200: {
      description:
        "What the phone's widgets show: the account's lists, the one changed last first, with the first items of each. The app saves it for the widget after each change; the widget asks again after its own changes. Works without a subscription.",
      content: { "application/json": { schema: widgetSnapshotSchema } },
    },
    401: errorResponses[401],
  },
});

async function editableForFree(store: ListStore, accountId: string, listId: string) {
  try {
    await store.forV4Owner(accountId, listId, false);
    return listId;
  } catch (error) {
    if (error instanceof SubscriptionsError) return [];
    throw error;
  }
}

export const readWidgetListsRoute = accountRoutes<ImportsBindings>().openapi(
  route,
  async (context) => {
    const { store: imports, accountId } = importsContext(context);
    const store = context.env.lists;
    const lists = await readWidgetLists({
      accountId,
      recentLists: () => store.recentLists(accountId, widgetLimits.lists),
      planEnded: (id) => confirmedLapsed(subscriptionsContext(context.env), id),
      freeLists: async () => {
        const active = await imports.activeLists(accountId);
        return (
          await Promise.all(active.map((id) => editableForFree(store, accountId, id)))
        ).flat();
      },
    });
    return context.json(
      {
        lists: lists.map(({ list, items, preferences, readOnly }) =>
          widgetList(list, items, preferences ?? newListPreferences, readOnly),
        ),
      },
      200,
    );
  },
);
