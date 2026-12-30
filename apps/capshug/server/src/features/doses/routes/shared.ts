import { doseChangesSchema } from "@capshug/contracts";

export const doseChangesResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: doseChangesSchema } },
});
