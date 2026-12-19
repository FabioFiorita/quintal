import { courseEndSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { setCourseEnd } from "../domain.ts";
import {
  changeAlarms,
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
} from "./shared.ts";

const route = createRoute({
  method: "put",
  path: "/medicines/{medicineId}/course-end",
  request: { params: medicineParams, body: jsonBody(courseEndSchema) },
  responses: {
    200: medicineResponse("Treatment end set; null clears either end"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const setCourseEndRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const end = context.req.valid("json");
  return context.json(
    await changeAlarms(context, "track", medicineId, async (medicines) =>
      setCourseEnd(medicines, medicineId, end),
    ),
    200,
  );
});
