import { courseEndSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { setCourseEnd } from "../domain.ts";
import { changeAlarms } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams, medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "put",
  path: "/medicines/{medicineId}/course-end",
  request: { params: medicineParams, body: jsonBody(courseEndSchema) },
  responses: {
    200: medicineResponse("Treatment end set; null clears either end"),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const setCourseEndRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const end = context.req.valid("json");
  return context.json(
    await changeAlarms(context, medicineId, async (medicines) =>
      setCourseEnd(medicines, medicineId, end),
    ),
    200,
  );
});
