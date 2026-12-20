import { achievementsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { readAchievements } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { achievementsContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/achievements",
  responses: {
    200: {
      description:
        "The badges the account earned and, per track, the count so far with the next badge. Badges are earned on the server when doses are taken and are never taken back. Works without a subscription.",
      content: { "application/json": { schema: achievementsSchema } },
    },
    401: errorResponses[401],
  },
});

export const listAchievementsRoute = medicineRoutes("read").openapi(route, async (context) =>
  context.json(await readAchievements(achievementsContext(context, context.var.medicines)), 200),
);
