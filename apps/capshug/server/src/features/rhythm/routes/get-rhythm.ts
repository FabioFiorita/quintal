import { rhythmSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { readRhythm } from "../domain.ts";

const route = createRoute({
  method: "get",
  path: "/rhythm",
  responses: {
    200: {
      description:
        "How the person's doses have gone since the first one, across every medicine: the on-time streak achievements use and the longest one, the on-time share, the doses taken, how complete each of the last 84 days was, and each medicine's on-time share this month against the same days of last month. Works without a subscription.",
      content: { "application/json": { schema: rhythmSchema } },
    },
    401: errorResponses[401],
  },
});

export const getRhythmRoute = medicineRoutes("read").openapi(route, async (context) =>
  context.json(await readRhythm(context.var.medicines), 200),
);
