import { doseVersionsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { undoDoses } from "../domain.ts";
import { errors, medicineRoutes } from "../../medicines/routes/shared.ts";
import { doseChangesResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/doses/undo",
  request: { body: jsonBody(doseVersionsSchema) },
  responses: {
    200: doseChangesResponse(
      "Taken or skipped doses back to pending, with their stock movements removed. An as-needed dose is deleted.",
    ),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const undoDosesRoute = medicineRoutes("track").openapi(route, async (context) => {
  const { doses } = context.req.valid("json");
  return context.json(await undoDoses(context.var.medicines, doses), 200);
});
