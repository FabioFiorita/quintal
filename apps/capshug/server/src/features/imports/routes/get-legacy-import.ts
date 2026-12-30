import { legacyImportStatusSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { legacyImportReceipt } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { importsContext } from "../../../http/contexts.ts";

const route = createRoute({
  method: "get",
  path: "/imports/legacy",
  responses: {
    200: {
      description:
        "Whether the account already brought in the old app's data. Open without a subscription.",
      content: { "application/json": { schema: legacyImportStatusSchema } },
    },
    ...errors(401),
  },
});

export const getLegacyImportRoute = capshugRoutes("read").openapi(route, async (context) =>
  context.json({ receipt: await legacyImportReceipt(importsContext(context)) }, 200),
);
