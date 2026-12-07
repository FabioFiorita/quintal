import { deviceSchema, registerDeviceSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { registerDevice } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { devicesContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/devices",
  request: { body: jsonBody(registerDeviceSchema) },
  responses: {
    200: {
      description:
        "The device gets this account's reminders. Registering again updates its token, language and critical alert permission, and turns a rejected device back on. Works without a subscription, so a lapsed subscriber keeps getting reminders for the medicines already saved while the app is opened at least once every 30 days.",
      content: { "application/json": { schema: deviceSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    429: errorResponses[429],
  },
});

export const registerDeviceRoute = medicineRoutes().openapi(route, async (context) =>
  context.json(await registerDevice(await devicesContext(context), context.req.valid("json")), 200),
);
