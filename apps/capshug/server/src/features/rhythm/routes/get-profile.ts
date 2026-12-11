import { rhythmProfileSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { readProfile } from "../domain.ts";
import { chapterLanguage, rhythmContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/rhythm/profile",
  responses: {
    200: {
      description:
        "The chapters of the person's rhythm profile, opened at 50, 200, 500 and 1,000 doses taken, each with the facts the server picked when it opened and their sentences in the language of Accept-Language once written, and the doses still to take before the next one. Works without a subscription.",
      content: { "application/json": { schema: rhythmProfileSchema } },
    },
    401: errorResponses[401],
  },
});

export const getRhythmProfileRoute = medicineRoutes().openapi(route, async (context) =>
  context.json(
    await readProfile(
      rhythmContext(context, await medicinesContext(context, "read")),
      chapterLanguage(context),
    ),
    200,
  ),
);
