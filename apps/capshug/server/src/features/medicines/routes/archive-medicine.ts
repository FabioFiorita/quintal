import { createRoute } from "@hono/zod-openapi";
import { archiveMedicine } from "../domain.ts";
import { changeAlarms } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams, medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/archive",
  request: { params: medicineParams },
  responses: {
    200: medicineResponse("Medicine archived with its history; any pause ends now"),
    ...errors(400, 401, 402, 404, 429, 503),
  },
});

export const archiveMedicineRoute = capshugRoutes("archive").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(
    await changeAlarms(context, medicineId, async (medicines) =>
      archiveMedicine(medicines, medicineId),
    ),
    200,
  );
});
