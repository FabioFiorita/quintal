import { doseVersionsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { deleteDoses } from "../domain.ts";
import { errors, medicineRoutes } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/delete",
  request: { body: jsonBody(doseVersionsSchema) },
  responses: {
    200: doseChangesResponse(
      "Doses deleted from the history with their stock movements, so a taken dose gives its stock back. A scheduled dose from today on goes back to not taken instead, even after its schedule changed or its medicine was paused or archived; `deleteReopens` in the contracts says which.",
    ),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const deleteDosesRoute = medicineRoutes("track").openapi(route, async (context) => {
  const { doses } = context.req.valid("json");
  return context.json(await deleteDoses(context.var.medicines, doses), 200);
});
