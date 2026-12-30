import {
  reminderPreferencesSchema,
  timeZoneHeader,
  updateReminderPreferencesSchema,
} from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateReminderPreferences } from "../domain.ts";
import { errors, capshugRoutes, phoneTimeZone } from "../../../http/routes.ts";
import { preferencesContext } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/reminders/preferences",
  request: {
    headers: phoneTimeZone,
    body: jsonBody(updateReminderPreferencesSchema),
  },
  responses: {
    200: {
      description:
        "The preferences after the change; fields left out keep their value. Works without a subscription, so anyone can turn a reminder off.",
      content: { "application/json": { schema: reminderPreferencesSchema } },
    },
    ...errors(400, 401, 429),
  },
});

export const updateReminderPreferencesRoute = capshugRoutes("read").openapi(
  route,
  async (context) => {
    const timeZone = context.req.valid("header")[timeZoneHeader];
    return context.json(
      await updateReminderPreferences(
        preferencesContext(context),
        context.req.valid("json"),
        timeZone,
      ),
      200,
    );
  },
);
