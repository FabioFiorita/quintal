import { OpenAPIHono } from "@hono/zod-openapi";
import { demoSource } from "./features/monthly-review/demo.ts";
import type { ReviewSource } from "./features/monthly-review/domain.ts";
import { monthlyReviewRoutes } from "./features/monthly-review/routes.ts";

export function createApp(source: ReviewSource = demoSource) {
  return new OpenAPIHono()
    .use("*", async (context, next) => {
      await next();
      context.header("Cache-Control", "no-store");
    })
    .route("/", monthlyReviewRoutes(source));
}
