import {
  legacyImportPayloadSchema,
  legacyImportResultSchema,
  normalizeLegacyImport,
} from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { importHistory } from "../../../actions/import-history.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { importHistoryContext } from "../../../http/contexts.ts";

const route = createRoute({
  method: "post",
  path: "/imports/legacy",
  request: { body: jsonBody(legacyImportPayloadSchema) },
  responses: {
    201: {
      description:
        "Every medicine, schedule, past dose, refill, pause and badge came in with new ids, and the stock adds up to the old app's count. Badges and rhythm chapters the imported doses reach are earned, without a notification. Open without a subscription; importing at least one medicine keeps basic tracking for up to two non-archived medicines.",
      content: { "application/json": { schema: legacyImportResultSchema } },
    },
    200: {
      description: "The account had already imported, so nothing was added; the first receipt",
      content: { "application/json": { schema: legacyImportResultSchema } },
    },
    ...errors(400, 401, 409, 429),
  },
});

export const importLegacyRoute = capshugRoutes("read").openapi(route, async (context) => {
  const plan = normalizeLegacyImport(context.req.valid("json"));
  const result = await importHistory(importHistoryContext(context), plan);
  return result.alreadyImported ? context.json(result, 200) : context.json(result, 201);
});
