import { createRoute } from "@hono/zod-openapi";
import { introduceComputerSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { computerRoutes, errors } from "../../access/routes/shared.ts";

const introduce = createRoute({
  method: "put",
  path: "/computer",
  description: "Says which machine this is, so a computer linked again finds its reviews.",
  request: { body: jsonBody(introduceComputerSchema) },
  responses: { 204: { description: "Known" }, ...errors(400, 401) },
});

export const introduceSelfRoute = computerRoutes().openapi(introduce, async (context) => {
  const { computers } = context.env;
  const { computer } = await computers.withSecret(context.var.secretHash);
  await computers.introduce(computer, context.req.valid("json").machineId);
  return context.body(null, 204);
});
