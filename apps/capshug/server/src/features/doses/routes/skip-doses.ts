import { doseVersionsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { skipDoses } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/skip",
  request: { body: jsonBody(doseVersionsSchema) },
  responses: {
    200: doseChangesResponse("The doses skipped; stock is left as it was."),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const skipDosesRoute = medicineRoutes().openapi(route, async (context) => {
  const { doses } = context.req.valid("json");
  return context.json(await skipDoses(await medicinesContext(context, "change"), doses), 200);
});
