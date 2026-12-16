import { hasBasicTracking, widgetSnapshotSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { confirmedLapsed, subscriptionsContext } from "@quintal/subscriptions/server";
import { readUpcoming } from "../../doses/domain.ts";
import { readWidgetMedicines } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/widgets/snapshot",
  responses: {
    200: {
      description:
        "What the home screen widgets show: the doses still to take through the end of tomorrow, with their medicine names, each medicine's stock, and whether Take needs a subscription first. The app saves it for the widget after each change; the widget asks again after its Take. Works without a subscription.",
      content: { "application/json": { schema: widgetSnapshotSchema } },
    },
    401: errorResponses[401],
  },
});

export const readWidgetSnapshotRoute = medicineRoutes().openapi(route, async (context) => {
  const doses = await medicinesContext(context, "read");
  return context.json(
    {
      ...(await readUpcoming(doses)),
      medicines: await readWidgetMedicines(doses),
      subscriptionRequired:
        (await confirmedLapsed(subscriptionsContext(context.env), doses.accountId)) &&
        !hasBasicTracking(
          await context.env.imports.receipt(doses.accountId),
          await doses.store.countMedicines(doses.accountId, "nonArchived"),
        ),
    },
    200,
  );
});
