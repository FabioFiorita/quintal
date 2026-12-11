import { takeDosesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { awardAchievements } from "../../achievements/domain.ts";
import { achievementsContext } from "../../achievements/routes/shared.ts";
import { openChapters } from "../../rhythm/routes/shared.ts";
import { takeDoses } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { clearResolvedReminders, doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/take",
  request: { body: jsonBody(takeDosesSchema) },
  responses: {
    200: doseChangesResponse(
      "One dose or every dose of a time group taken, each with a stock movement. Stock stops at 0; a dose taken early is accepted. Badges the account reached are earned. A silent push clears their reminders on the account's devices.",
    ),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const takeDosesRoute = medicineRoutes().openapi(route, async (context) => {
  const { doses, takenAt } = context.req.valid("json");
  const doseContext = await medicinesContext(context, "change");
  const changes = await takeDoses(doseContext, doses, takenAt);
  await awardAchievements(achievementsContext(context, doseContext), changes);
  await openChapters(context, doseContext, changes);
  await clearResolvedReminders(context, doseContext.accountId, changes);
  return context.json(changes, 200);
});
