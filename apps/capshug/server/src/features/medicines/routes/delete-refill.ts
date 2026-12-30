import { createRoute } from "@hono/zod-openapi";
import { deleteRefill } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineResponse, refillParams } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/refills/{refillId}",
  request: { params: refillParams },
  responses: {
    200: medicineResponse(
      "Refill deleted; its quantity leaves the stock, which goes below 0 if doses already used it",
    ),
    ...errors(401, 402, 404, 429, 503),
  },
});

export const deleteRefillRoute = capshugRoutes("change").openapi(route, async (context) => {
  const { refillId } = context.req.valid("param");
  return context.json(await deleteRefill(context.var.medicines, refillId), 200);
});
