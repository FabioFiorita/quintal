import { normalizeV4Import, v4ImportPayloadSchema, v4ImportResultSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { importV4 } from "../domain.ts";
import { importsContext } from "../../../http/contexts.ts";
import { accountRoutes, errors } from "../../../http/routes.ts";

const route = createRoute({
  method: "post",
  path: "/imports/v4",
  request: { body: jsonBody(v4ImportPayloadSchema) },
  responses: {
    201: {
      description:
        "Every list, tag and item came in with new ids. A nonempty import unlocks limited editing of selected Simple and Stepper lists.",
      content: { "application/json": { schema: v4ImportResultSchema } },
    },
    200: {
      description: "The account had already imported, so nothing was added; the first receipt",
      content: { "application/json": { schema: v4ImportResultSchema } },
    },
    ...errors(400, 401, 409, 429),
  },
});

export const importV4Route = accountRoutes().openapi(route, async (context) => {
  const plan = normalizeV4Import(context.req.valid("json"));
  const result = await importV4(importsContext(context), plan);
  if (result.alreadyImported) return context.json(result, 200);
  return context.json(result, 201);
});
