import { reportQuerySchema, reportSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { readReport } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/reports",
  request: { query: reportQuerySchema },
  responses: {
    200: {
      description:
        "How the doses in the period went, overall, by medicine and over time, with the spending from priced refills per currency. Archived medicines' doses and refills are included.",
      content: { "application/json": { schema: reportSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
  },
});

export const getReportRoute = medicineRoutes().openapi(route, async (context) => {
  const query = context.req.valid("query");
  return context.json(await readReport(await medicinesContext(context, "read"), query), 200);
});
