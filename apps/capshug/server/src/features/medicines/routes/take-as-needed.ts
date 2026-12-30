import { takeAsNeededSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { recordAsNeededDose } from "../../../actions/record-doses.ts";
import { recordDosesContext } from "../../../http/contexts.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { doseChangesResponse, medicineParams } from "./shared.ts";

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
  const changes = await recordAsNeededDose(recordDosesContext(context), medicineId, input);
  return context.json(changes, 201);
});
