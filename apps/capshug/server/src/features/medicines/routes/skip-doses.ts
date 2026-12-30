import { doseVersionsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { skipDoses } from "../doses/domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { clearResolvedReminders } from "../../../http/alarms.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/skip",
  request: { body: jsonBody(doseVersionsSchema) },
  responses: {
    200: doseChangesResponse(
      "The doses skipped; stock is left as it was. A silent push clears their reminders on the account's devices.",
    ),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const skipDosesRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { doses } = context.req.valid("json");
  const doseContext = context.var.medicines;
  const changes = await skipDoses(doseContext, doses);
  clearResolvedReminders(context, doseContext.accountId, changes);
  return context.json(changes, 200);
});
