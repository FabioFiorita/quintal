import { takeDosesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { recordTakenDoses } from "../../../actions/record-doses.ts";
import { recordDosesContext } from "../../../http/contexts.ts";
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
  const changes = await recordTakenDoses(recordDosesContext(context), context.req.valid("json"));
  clearResolvedReminders(context, context.var.medicines.accountId, changes);
  return context.json(changes, 200);
});
