import { editRefillSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { editRefill } from "../domain.ts";
import {
  errorResponses,
  medicineResponse,
  medicineRoutes,
  medicinesContext,
  refillParams,
} from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/refills/{refillId}",
  request: { params: refillParams, body: jsonBody(editRefillSchema) },
  responses: {
    200: medicineResponse("Refill corrected; the stock follows its new quantity"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const editRefillRoute = medicineRoutes().openapi(route, async (context) => {
  const { refillId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(
    await editRefill(await medicinesContext(context, "change"), refillId, changes),
    200,
  );
});
