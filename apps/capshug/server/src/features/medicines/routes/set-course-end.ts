import { courseEndSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { setCourseEnd } from "../domain.ts";
import {
  errorResponses,
  json,
  medicineParams,
  medicineResponse,
  medicineRoutes,
  medicinesContext,
} from "./shared.ts";

const route = createRoute({
  method: "put",
  path: "/medicines/{medicineId}/course-end",
  request: { params: medicineParams, body: json(courseEndSchema) },
  responses: {
    200: medicineResponse("Treatment end set; null clears either end"),
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
    429: errorResponses[429],
  },
});

export const setCourseEndRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const end = context.req.valid("json");
  return context.json(await setCourseEnd(await medicinesContext(context), medicineId, end), 200);
});
