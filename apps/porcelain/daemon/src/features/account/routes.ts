import { createRoute } from "@hono/zod-openapi";
import { accountLinkSchema } from "@porcelain/contracts";
import { requireToken } from "../../access/guard.ts";
import { answer, daemonRoutes, errors } from "../../routes.ts";

const path = "/account";

const read = createRoute({
  method: "get",
  path,
  responses: { ...answer("Whose account this computer is in", accountLinkSchema), ...errors(401) },
});

const link = createRoute({
  method: "post",
  path,
  description: "Asks the account server for a link. A person approves it in a browser.",
  responses: {
    ...answer("Waiting for the approval", accountLinkSchema),
    ...errors(401, 409, 503),
  },
});

const unlink = createRoute({
  method: "delete",
  path,
  responses: {
    204: { description: "Nobody reaches this computer through the account" },
    ...errors(401, 503),
  },
});

const routes = daemonRoutes();
routes.use(path, requireToken);

export const accountRoutes = routes
  .openapi(read, async (context) => context.json(await context.env.account.state(), 200))
  .openapi(link, async (context) => context.json(await context.env.account.link(), 200))
  .openapi(unlink, async (context) => {
    await context.env.account.unlink();
    return context.body(null, 204);
  });
