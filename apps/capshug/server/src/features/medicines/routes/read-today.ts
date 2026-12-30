import { todayQuerySchema, todaySchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { subscriptionsContext } from "@quintal/subscriptions/server";
import { readTodayAndStop } from "../../../actions/read-today.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/today",
  request: { query: todayQuerySchema },
  responses: {
    200: {
      description:
        "The day's doses: pending and late ones grouped by time, then missed ones, then taken and skipped ones. Doses that passed their window are saved as missed first.",
      content: { "application/json": { schema: todaySchema } },
    },
    ...errors(400, 401, 404),
  },
});

export const readTodayRoute = capshugRoutes("read").openapi(route, async (context) => {
  const { date, personId } = context.req.valid("query");
  const today = await readTodayAndStop(
    {
      ...context.var.medicines,
      subscriptions: subscriptionsContext(context.env),
      reminders: context.env.reminders,
    },
    date,
    personId,
  );
  return context.json(today, 200);
});
