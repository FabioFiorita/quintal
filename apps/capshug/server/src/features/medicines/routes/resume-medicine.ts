import { createRoute } from "@hono/zod-openapi";
import { resumeMedicine } from "../domain.ts";
import {
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
  medicinesContext,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/resume",
  request: { params: medicineParams },
  responses: {
    200: medicineResponse("Medicine resumed; any pause ends now"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const resumeMedicineRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(
    await resumeMedicine(await medicinesContext(context, "change"), medicineId),
    200,
  );
});
