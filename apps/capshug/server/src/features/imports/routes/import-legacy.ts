import {
  legacyImportPayloadSchema,
  legacyImportResultSchema,
  normalizeLegacyImport,
} from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { awardReachedBadges } from "../../achievements/domain.ts";
import { achievementsContext } from "../../achievements/routes/shared.ts";
import { unlockReachedChapters } from "../../rhythm/domain.ts";
import { rhythmContext } from "../../rhythm/routes/shared.ts";
import { importLegacy } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { importsContext } from "./shared.ts";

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
    400: errorResponses[400],
    401: errorResponses[401],
    409: errorResponses[409],
    429: errorResponses[429],
  },
});

export const importLegacyRoute = medicineRoutes().openapi(route, async (context) => {
  const plan = normalizeLegacyImport(context.req.valid("json"));
  const imports = await importsContext(context);
  const result = await importLegacy(imports, plan);
  if (result.alreadyImported) return context.json(result, 200);
  await awardReachedBadges(achievementsContext(context, imports), true);
  await unlockReachedChapters(rhythmContext(context, imports));
  return context.json(result, 201);
});
