import { personQuerySchema, rhythmSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { readRhythm } from "../domain.ts";

const route = createRoute({
  method: "get",
  path: "/rhythm",
  request: { query: personQuerySchema },
  responses: {
    200: {
      description:
        "How the person's doses have gone since the first one, across every medicine: the on-time streak, which achievements also use for the account holder, and the longest one, the on-time share, the doses taken, how complete each of the last 84 days was, and each medicine's on-time share this month against the same days of last month. Works without a subscription.",
      content: { "application/json": { schema: rhythmSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
  },
});

export const getRhythmRoute = medicineRoutes("read").openapi(route, async (context) => {
  const { personId } = context.req.valid("query");
  return context.json(await readRhythm(context.var.medicines, personId), 200);
});
