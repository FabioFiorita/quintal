import {
  normalizeV4Import,
  v4ImportPayloadSchema,
  v4ImportResultSchema,
  type ApiErrorCode,
} from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody, validatedRoutes } from "@quintal/api/server";
import { importV4 } from "../domain.ts";
import { errorResponses } from "../../lists/routes/shared.ts";
import { importsContext, type ImportsEnv } from "./shared.ts";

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
    400: errorResponses[400],
    401: errorResponses[401],
    409: errorResponses[409],
    429: errorResponses[429],
  },
});

export const importV4Route = validatedRoutes<ImportsEnv, ApiErrorCode>().openapi(
  route,
  async (context) => {
    const plan = normalizeV4Import(context.req.valid("json"));
    const result = await importV4(await importsContext(context), plan);
    if (result.alreadyImported) return context.json(result, 200);
    return context.json(result, 201);
  },
);
