import { alarmCoverageSchema, deviceParamsSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { reportAlarms } from "../domain.ts";
import { errors, medicineRoutes } from "../../medicines/routes/shared.ts";
import { devicesContext } from "./shared.ts";

const route = createRoute({
  method: "put",
  path: "/devices/{deviceId}/alarms",
  request: { params: deviceParamsSchema, body: jsonBody(alarmCoverageSchema) },
  responses: {
    204: {
      description:
        "The doses this device will ring as alarms. An alarm-mode dose that an active device covers gets no regular reminder; one no device covers gets a regular push.",
    },
    ...errors(400, 401, 404, 429),
  },
});

export const reportAlarmsRoute = medicineRoutes("read").openapi(route, async (context) => {
  const { deviceId } = context.req.valid("param");
  const { doseIds } = context.req.valid("json");
  await reportAlarms(devicesContext(context), deviceId, doseIds);
  return context.body(null, 204);
});
