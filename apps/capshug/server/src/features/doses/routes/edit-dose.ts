import { editDoseSchema } from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { awardAchievements } from "../../achievements/domain.ts";
import { achievementsContext } from "../../achievements/routes/shared.ts";
import { openChapters } from "../../rhythm/routes/shared.ts";
import { editDose } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/doses/{doseId}",
  request: { params: z.object({ doseId: z.uuid() }), body: jsonBody(editDoseSchema) },
  responses: {
    200: doseChangesResponse(
      "A dose corrected: its status, when it was taken, or its amount. Its stock movement follows: added when it turns taken, recounted when the amount changes, removed when it no longer counts as taken. Stock stops at 0. When the dose ends up taken, badges the account reached are earned.",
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

export const editDoseRoute = medicineRoutes().openapi(route, async (context) => {
  const { doseId } = context.req.valid("param");
  const edit = context.req.valid("json");
  const doseContext = await medicinesContext(context, "change");
  const changes = await editDose(doseContext, doseId, edit);
  await awardAchievements(achievementsContext(context, doseContext), changes);
  await openChapters(context, doseContext, changes);
  return context.json(changes, 200);
});
