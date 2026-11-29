import { z } from "zod";

export const accountsResponseSchema = z.object({
  accounts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.enum(["bank", "credit_card"]),
      balance: z.number().nullable(),
      currency: z.string(),
      updatedAt: z.string().nullable(),
    }),
  ),
  issues: z.array(z.string()),
});

export const monthReviewSchema = z.object({
  transactions: z.array(
    z.object({
      id: z.string(),
      description: z.string(),
      amount: z.number(),
      currency: z.string(),
      date: z.string(),
      status: z.enum(["POSTED", "PENDING", "UNKNOWN"]),
      type: z.enum(["DEBIT", "CREDIT", "UNKNOWN"]),
      billId: z.string().nullable(),
    }),
  ),
  bills: z.array(
    z.object({
      id: z.string(),
      dueDate: z.string(),
      amount: z.number(),
      currency: z.string(),
    }),
  ),
  issues: z.array(z.string()),
});

export type AccountsResponse = z.infer<typeof accountsResponseSchema>;
export type MonthReview = z.infer<typeof monthReviewSchema>;
