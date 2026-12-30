import { doseChangesSchema, medicineSchema } from "@capshug/contracts";
import { z } from "@hono/zod-openapi";

export const medicineParams = z.object({ medicineId: z.uuid() });
export const refillParams = z.object({ refillId: z.uuid() });

export const medicineResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: medicineSchema } },
});

export const doseChangesResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: doseChangesSchema } },
});
