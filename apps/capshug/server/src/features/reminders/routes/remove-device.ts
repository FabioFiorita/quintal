import { deviceParamsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { removeDevice } from "../domain.ts";
import { errors, medicineRoutes } from "../../medicines/routes/shared.ts";
import { devicesContext } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/devices/{deviceId}",
  request: { params: deviceParamsSchema },
  responses: {
    204: {
      description:
        "The device gets no more reminders, as on sign out. Removing a device that isn't there also answers 204.",
    },
    ...errors(401, 429),
  },
});

export const removeDeviceRoute = medicineRoutes("read").openapi(route, async (context) => {
  const { deviceId } = context.req.valid("param");
  await removeDevice(devicesContext(context), deviceId);
  return context.body(null, 204);
});
