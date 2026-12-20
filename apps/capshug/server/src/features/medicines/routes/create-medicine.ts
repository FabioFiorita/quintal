import { createMedicineSchema, timeZoneHeader, timeZoneSchema } from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { createMedicine } from "../domain.ts";
import { errorResponses, medicineResponse, medicineRoutes, medicinesContext } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines",
  request: {
    headers: z.object({
      [timeZoneHeader]: timeZoneSchema
        .optional()
        .describe(
          "The phone's time zone. Required on the account's first medicine, which sets up the person it belongs to.",
        ),
    }),
    body: jsonBody(createMedicineSchema),
  },
  responses: {
    201: medicineResponse("Medicine created with its schedules"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const createMedicineRoute = medicineRoutes("read").openapi(route, async (context) => {
  const input = context.req.valid("json");
  const timeZone = context.req.valid("header")[timeZoneHeader];
  return context.json(
    await createMedicine(
      await medicinesContext(context, input.stock == null ? "add" : "change"),
      input,
      timeZone,
    ),
    201,
  );
});
