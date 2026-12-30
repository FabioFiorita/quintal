import { createRoute } from "@hono/zod-openapi";
import { deleteMedicine } from "../domain.ts";
import { changeAlarms } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/medicines/{medicineId}",
  request: { params: medicineParams },
  responses: {
    204: { description: "Medicine deleted for good, with its schedules, pauses and stock record" },
    ...errors(400, 401, 402, 404, 429, 503),
  },
});

export const deleteMedicineRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  await changeAlarms(context, medicineId, async (medicines) =>
    deleteMedicine(medicines, medicineId),
  );
  return context.body(null, 204);
});
