import { updateMedicineSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateMedicine } from "../domain.ts";
import { changeAlarms } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams, medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/medicines/{medicineId}",
  request: { params: medicineParams, body: jsonBody(updateMedicineSchema) },
  responses: {
    200: medicineResponse("Medicine changed; past schedule revisions are kept"),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const updateMedicineRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(
    await changeAlarms(context, medicineId, async (medicines) =>
      updateMedicine(medicines, medicineId, changes),
    ),
    200,
  );
});
