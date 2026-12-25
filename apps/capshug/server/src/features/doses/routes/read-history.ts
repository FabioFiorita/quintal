import { historyQuerySchema, historySchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { readHistory } from "../domain.ts";
import { errors, medicineRoutes } from "../../medicines/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/history",
  request: { query: historyQuerySchema },
  responses: {
    200: {
      description:
        "Everything recorded on one day: each dose in any state, archived medicines included, and the refills bought that day.",
      content: { "application/json": { schema: historySchema } },
    },
    ...errors(400, 401, 404),
  },
});

export const readHistoryRoute = medicineRoutes("read").openapi(route, async (context) => {
  const { date, personId } = context.req.valid("query");
  return context.json(await readHistory(context.var.medicines, date, personId), 200);
});
