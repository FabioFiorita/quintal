import { todayQuerySchema, todaySchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { subscriptionsContext } from "@quintal/subscriptions/server";
import { readToday } from "../domain.ts";
import { remindersStopFor } from "../../reminders/plan-ended.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";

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
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
  },
});

export const readTodayRoute = medicineRoutes("read").openapi(route, async (context) => {
  const { date, personId } = context.req.valid("query");
  const doses = context.var.medicines;
  const stop = await remindersStopFor(
    { subscriptions: subscriptionsContext(context.env), reminders: context.env.reminders },
    doses.accountId,
    context.env.now(),
  );
  return context.json(
    {
      ...(await readToday(doses, date, personId)),
      remindersStopOn: stop?.on ?? null,
      remindersStopAt: stop?.at ?? null,
      remindersStopReason: stop?.reason ?? null,
    },
    200,
  );
});
