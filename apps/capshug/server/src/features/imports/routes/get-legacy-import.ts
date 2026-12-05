import { legacyImportStatusSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { legacyImportReceipt } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { importsContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/imports/legacy",
  responses: {
    200: {
      description:
        "Whether the account already brought in the old app's data. Open without a subscription.",
      content: { "application/json": { schema: legacyImportStatusSchema } },
    },
    401: errorResponses[401],
  },
});

export const getLegacyImportRoute = medicineRoutes().openapi(route, async (context) =>
  context.json({ receipt: await legacyImportReceipt(await importsContext(context)) }, 200),
);
