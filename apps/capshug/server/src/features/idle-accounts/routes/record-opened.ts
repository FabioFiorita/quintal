import { createRoute } from "@hono/zod-openapi";
import { errorResponses, medicineRoutes, signedInAccess } from "../../medicines/routes/shared.ts";
import { recordOpenedEveryMs } from "../domain.ts";

const route = createRoute({
  method: "post",
  path: "/opened",
  responses: {
    204: {
      description:
        "The app came to the screen. An account without a subscription that nobody opens for 30 days gets one last push and its reminders stop; after a year it is deleted, with emails 30 and 7 days before. Opening the app resumes the reminders and cancels the deletion. Called on every launch and return to the app, whatever screen it opens on; the server writes at most once an hour. Works without a subscription.",
    },
    401: errorResponses[401],
    429: errorResponses[429],
  },
});

export const recordOpenedRoute = medicineRoutes().openapi(route, async (context) => {
  const accountId = await signedInAccess(context, "read");
  const now = context.env.now();
  await context.env.idleAccounts.recordOpened(
    accountId,
    now,
    new Date(Date.parse(now) - recordOpenedEveryMs).toISOString(),
  );
  return context.body(null, 204);
});
