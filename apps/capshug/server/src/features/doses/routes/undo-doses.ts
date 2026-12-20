import { doseVersionsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { undoDoses } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/undo",
  request: { body: jsonBody(doseVersionsSchema) },
  responses: {
    200: doseChangesResponse(
      "Taken or skipped doses back to pending, with their stock movements removed. An as-needed dose is deleted.",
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

export const undoDosesRoute = medicineRoutes("track").openapi(route, async (context) => {
  const { doses } = context.req.valid("json");
  return context.json(await undoDoses(context.var.medicines, doses), 200);
});
