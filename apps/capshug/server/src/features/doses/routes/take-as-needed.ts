import { takeAsNeededSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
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
      "An as-needed dose taken with its amount, and its stock movement. Sending the same id again returns the dose recorded first.",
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
  return context.json(
    await takeAsNeeded(await medicinesContext(context, "change"), medicineId, input),
    201,
  );
});
