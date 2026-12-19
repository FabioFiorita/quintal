import { createRoute } from "@hono/zod-openapi";
import { archiveMedicine } from "../domain.ts";
import {
  changeAlarms,
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/archive",
  request: { params: medicineParams },
  responses: {
    200: medicineResponse("Medicine archived with its history; any pause ends now"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const archiveMedicineRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(
    await changeAlarms(context, "archive", medicineId, async (medicines) =>
      archiveMedicine(medicines, medicineId),
    ),
    200,
  );
});
