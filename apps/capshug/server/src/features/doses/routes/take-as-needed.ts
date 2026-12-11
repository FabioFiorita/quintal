import { takeAsNeededSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { awardAchievements } from "../../achievements/domain.ts";
import { achievementsContext } from "../../achievements/routes/shared.ts";
import { openChapters } from "../../rhythm/routes/shared.ts";
import { takeAsNeeded } from "../domain.ts";
import {
  errorResponses,
  medicineParams,
  medicineRoutes,
  medicinesContext,
} from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/doses",
  request: { params: medicineParams, body: jsonBody(takeAsNeededSchema) },
  responses: {
    201: doseChangesResponse(
      "An as-needed dose taken with its amount, and its stock movement. Badges the account reached are earned. Sending the same id again returns the dose recorded first.",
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

export const takeAsNeededRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const input = context.req.valid("json");
  const doseContext = await medicinesContext(context, "change");
  const changes = await takeAsNeeded(doseContext, medicineId, input);
  await awardAchievements(achievementsContext(context, doseContext), changes);
  await openChapters(context, doseContext, changes);
  return context.json(changes, 201);
});
