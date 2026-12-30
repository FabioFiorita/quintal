import { reminderPreferencesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { reminderPreferences } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { preferencesContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/reminders/preferences",
  responses: {
    200: {
      description:
        "Which optional reminders the account gets. Low-stock alerts are on until the person turns them off. Open without a subscription.",
      content: { "application/json": { schema: reminderPreferencesSchema } },
    },
    ...errors(401),
  },
});

export const getReminderPreferencesRoute = capshugRoutes("read").openapi(route, async (context) =>
  context.json(await reminderPreferences(preferencesContext(context)), 200),
);
