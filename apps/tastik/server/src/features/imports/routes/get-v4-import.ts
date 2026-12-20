import { v4ImportStatusSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { v4ImportReceipt } from "../domain.ts";
import { accountRoutes, errorResponses } from "../../lists/routes/shared.ts";
import { importsContext, type ImportsBindings } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/imports/v4",
  responses: {
    200: {
      description:
        "Whether the account already brought in its v4 lists. Open without a subscription.",
      content: { "application/json": { schema: v4ImportStatusSchema } },
    },
    401: errorResponses[401],
  },
});

export const getV4ImportRoute = accountRoutes<ImportsBindings>().openapi(route, async (context) =>
  context.json({ receipt: await v4ImportReceipt(importsContext(context)) }, 200),
);
