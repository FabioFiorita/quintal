import { takeAsNeededSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { awardAchievements } from "../../achievements/domain.ts";
import { achievementsContext } from "../../../http/contexts.ts";
import { openChapters } from "../../rhythm/routes/shared.ts";
import { takeAsNeeded } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/doses",
  request: { params: medicineParams, body: jsonBody(takeAsNeededSchema) },
  responses: {
    201: doseChangesResponse(
      "An as-needed dose taken with its amount, and its stock movement. Badges the account reached are earned. Sending the same id again returns the dose recorded first.",
    ),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const takeAsNeededRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const input = context.req.valid("json");
  const doseContext = context.var.medicines;
  const changes = await takeAsNeeded(doseContext, medicineId, input);
  await awardAchievements(achievementsContext(context, doseContext), changes);
  await openChapters(context, doseContext, changes);
  return context.json(changes, 201);
});
