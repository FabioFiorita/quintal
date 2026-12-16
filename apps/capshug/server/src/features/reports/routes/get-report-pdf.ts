import { reportPdfQuerySchema } from "@capshug/contracts";
import { translator } from "@capshug/i18n";
import { createRoute, z } from "@hono/zod-openapi";
import { readReportPdf } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/reports/pdf",
  request: { query: reportPdfQuerySchema },
  responses: {
    200: {
      description:
        "The report for a doctor as a PDF in the asked language: the period, the share of doses taken on time with each count, and every medicine with its schedules and counts.",
      content: { "application/pdf": { schema: z.string().openapi({ format: "binary" }) } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    503: errorResponses[503],
  },
});

export const getReportPdfRoute = medicineRoutes().openapi(route, async (context) => {
  const query = context.req.valid("query");
  const { fileName, bytes } = await readReportPdf(
    await medicinesContext(context, "generate"),
    query,
    (key, values) => translator(query.language)(key, values),
  );
  return context.body(bytes, 200, {
    "content-type": "application/pdf",
    "content-disposition": `attachment; filename="${fileName}"`,
  });
});
