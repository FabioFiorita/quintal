import { v4ImportStatusSchema, type ApiErrorCode } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { validatedRoutes } from "@quintal/api/server";
import { v4ImportReceipt } from "../domain.ts";
import { errorResponses } from "../../lists/routes/shared.ts";
import { importsContext, type ImportsEnv } from "./shared.ts";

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

export const getV4ImportRoute = validatedRoutes<ImportsEnv, ApiErrorCode>().openapi(
  route,
  async (context) =>
    context.json({ receipt: await v4ImportReceipt(await importsContext(context)) }, 200),
);
