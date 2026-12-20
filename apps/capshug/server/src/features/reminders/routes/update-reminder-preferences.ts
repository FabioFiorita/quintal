import {
  reminderPreferencesSchema,
  timeZoneHeader,
  timeZoneSchema,
  updateReminderPreferencesSchema,
} from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateReminderPreferences } from "../domain.ts";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { preferencesContext } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/reminders/preferences",
  request: {
    headers: z.object({
      [timeZoneHeader]: timeZoneSchema
        .optional()
        .describe(
          "The phone's time zone. Required when the account has no medicine yet, which sets up the person the preference belongs to.",
        ),
    }),
    body: jsonBody(updateReminderPreferencesSchema),
  },
  responses: {
    200: {
      description:
        "The preferences after the change; fields left out keep their value. Works without a subscription, so anyone can turn a reminder off.",
      content: { "application/json": { schema: reminderPreferencesSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    429: errorResponses[429],
  },
});

export const updateReminderPreferencesRoute = medicineRoutes("read").openapi(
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
