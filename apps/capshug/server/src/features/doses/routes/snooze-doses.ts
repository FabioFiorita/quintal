import { snoozeDosesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { snoozeDoses } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/snooze",
  request: { body: jsonBody(snoozeDosesSchema) },
  responses: {
    200: doseChangesResponse(
      "The doses come back as a reminder 5 or 15 minutes after the snooze was tapped, with no follow-up. Snoozing keeps each dose's version.",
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

export const snoozeDosesRoute = medicineRoutes().openapi(route, async (context) => {
  const { doses, minutes, snoozedAt } = context.req.valid("json");
  return context.json(
    await snoozeDoses(await medicinesContext(context, "change"), doses, minutes, snoozedAt),
    200,
  );
});
