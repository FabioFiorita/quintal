import { todayQuerySchema, todaySchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { readToday } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { dosesContext } from "./shared.ts";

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
  },
});

export const readTodayRoute = medicineRoutes().openapi(route, async (context) => {
  const { date } = context.req.valid("query");
  return context.json(await readToday(await dosesContext(context), date), 200);
});
