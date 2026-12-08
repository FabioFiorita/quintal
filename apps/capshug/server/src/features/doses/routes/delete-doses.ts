import { doseVersionsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { deleteDoses } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/delete",
  request: { body: jsonBody(doseVersionsSchema) },
  responses: {
    200: doseChangesResponse(
      "Doses deleted from the history with their stock movements, so a taken dose gives its stock back. A scheduled dose from today on goes back to not taken instead, even after its schedule changed or its medicine was paused or archived; `deleteReopens` in the contracts says which.",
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

export const deleteDosesRoute = medicineRoutes().openapi(route, async (context) => {
  const { doses } = context.req.valid("json");
  return context.json(await deleteDoses(await medicinesContext(context, "change"), doses), 200);
});
