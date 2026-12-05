import { devicesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { listDevices } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { devicesContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/devices",
  responses: {
    200: {
      description:
        "The devices that get this account's reminders, oldest first, including ones whose push token was rejected",
      content: { "application/json": { schema: devicesSchema } },
    },
    401: errorResponses[401],
  },
});

export const listDevicesRoute = medicineRoutes().openapi(route, async (context) =>
  context.json(await listDevices(await devicesContext(context)), 200),
);
