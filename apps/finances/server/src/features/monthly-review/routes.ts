import { accountsResponseSchema, monthReviewSchema } from "@finances/contracts";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { z } from "zod";
import { listAccounts, reviewMonth, type ReviewSource } from "./domain.ts";

const accounts = createRoute({
  method: "get",
  path: "/api/accounts",
  responses: {
    200: {
      description: "Available accounts and account-list issues",
      content: { "application/json": { schema: accountsResponseSchema } },
    },
  },
});

const errorSchema = z.object({ error: z.enum(["invalid_month", "account_not_found"]) });

const monthReview = createRoute({
  method: "get",
  path: "/api/accounts/{id}/months/{month}",
  request: {
    params: z.object({
      id: z.string().min(1),
      month: z
        .string()
        .length(7)
        .regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    }),
  },
  responses: {
    200: {
      description: "Monthly activity, statements and coverage issues for the selected account",
      content: { "application/json": { schema: monthReviewSchema } },
    },
    400: {
      description: "Invalid month",
      content: { "application/json": { schema: errorSchema } },
    },
    404: {
      description: "Account unavailable",
      content: { "application/json": { schema: errorSchema } },
    },
  },
});

export function monthlyReviewRoutes(source: ReviewSource) {
  return new OpenAPIHono()
    .openapi(accounts, (context) => context.json(listAccounts(source), 200))
    .openapi(
      monthReview,
      (context) => {
        const { id, month } = context.req.valid("param");
        const review = reviewMonth(source, id, month);
        if (!review) return context.json({ error: "account_not_found" } as const, 404);
        return context.json(review, 200);
      },
      (result, context) => {
        if (!result.success) return context.json({ error: "invalid_month" } as const, 400);
      },
    );
}
