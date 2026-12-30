import { apiErrorSchema, rhythmMonthSchema, summaryMonthSchema } from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { describeErrors } from "@quintal/api/server";
import { capshugRoutes } from "../../../http/routes.ts";
import { readMonth } from "../domain.ts";
import { chapterLanguage } from "./shared.ts";
import { rhythmContext } from "../../../http/contexts.ts";

const route = createRoute({
  method: "get",
  path: "/rhythm/months/{month}",
  request: { params: z.object({ month: summaryMonthSchema }) },
  responses: {
    200: {
      description:
        "The month's summary, made on the 1st at 9:00 in the person's time zone and announced with a push, with its sentences in the language of Accept-Language once written. Works without a subscription.",
      content: { "application/json": { schema: rhythmMonthSchema } },
    },
    ...describeErrors(apiErrorSchema, {
      400: "The month isn't YYYY-MM",
      401: "Not signed in",
      404: "No summary was made for this month (month_not_found)",
    }),
  },
});

export const getRhythmMonthRoute = capshugRoutes("read").openapi(route, async (context) => {
  const doses = context.var.medicines;
  const { month } = context.req.valid("param");
  return context.json(
    await readMonth(rhythmContext(context, doses), month, chapterLanguage(context)),
    200,
  );
});
