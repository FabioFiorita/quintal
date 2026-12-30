import { createMedicineSchema, timeZoneHeader } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createMedicine } from "../domain.ts";
import { accessToCreate } from "../../../http/plans.pure.ts";
import { errors, capshugRoutes, medicinesContext, phoneTimeZone } from "../../../http/routes.ts";
import { medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines",
  request: {
    headers: phoneTimeZone,
    body: jsonBody(createMedicineSchema),
  },
  responses: {
    201: medicineResponse("Medicine created with its schedules"),
    ...errors(400, 401, 402, 409, 429, 503),
  },
});

export const createMedicineRoute = capshugRoutes("read").openapi(route, async (context) => {
  const input = context.req.valid("json");
  const timeZone = context.req.valid("header")[timeZoneHeader];
  return context.json(
    await createMedicine(await medicinesContext(context, accessToCreate(input)), input, timeZone),
    201,
  );
});
