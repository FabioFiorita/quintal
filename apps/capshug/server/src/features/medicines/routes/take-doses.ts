import { takeDosesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { awardAchievements } from "../../achievements/domain.ts";
import { achievementsContext } from "../../../http/contexts.ts";
import { openChapters } from "../../rhythm/routes/shared.ts";
import { takeDoses } from "../doses/domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { clearResolvedReminders } from "../../../http/alarms.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/take",
  request: { body: jsonBody(takeDosesSchema) },
  responses: {
    200: doseChangesResponse(
      "One dose or every dose of a time group taken, each with a stock movement. Stock stops at 0; a dose taken early is accepted. Badges the account reached are earned. A silent push clears their reminders on the account's devices.",
    ),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const takeDosesRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { doses, takenAt } = context.req.valid("json");
  const doseContext = context.var.medicines;
  const changes = await takeDoses(doseContext, doses, takenAt);
  await awardAchievements(achievementsContext(context, doseContext), changes);
  await openChapters(context, doseContext, changes);
  clearResolvedReminders(context, doseContext.accountId, changes);
  return context.json(changes, 200);
});
