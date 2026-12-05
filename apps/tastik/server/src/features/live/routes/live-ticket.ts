import { liveTicketSchema } from "@tastik/contracts";
import { createRoute } from "@hono/zod-openapi";
import { liveTicket } from "../domain.ts";
import { liveTickets } from "../ticket.ts";
import { errorResponses, listParams, listRoutes, listsContext } from "../../lists/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/lists/{listId}/live",
  request: { params: listParams },
  responses: {
    200: {
      description: "A ticket that opens the list's live connection for a minute",
      content: { "application/json": { schema: liveTicketSchema } },
    },
    401: errorResponses[401],
    404: errorResponses[404],
  },
});

export const liveTicketRoute = listRoutes().openapi(route, async (context) => {
  const { listId } = context.req.valid("param");
  const ticket = await liveTicket(
    { ...(await listsContext(context, "read")), tickets: liveTickets(context.env.liveSecret) },
    listId,
  );
  context.header("cache-control", "no-store");
  return context.json(ticket, 200);
});
