import { z } from "zod";
import { keySchema, longTextSchema, timestampSchema } from "../shared.ts";
import { agentKinds, deliveryStatuses } from "../values.pure.ts";

export const sendToAgentSchema = z.object({
  claimIds: z
    .array(keySchema)
    .max(200)
    .optional()
    .describe("Every decision not sent yet when absent. An empty list sends the message alone."),
  message: longTextSchema.default(""),
});

export const deliverySchema = z.object({
  id: z.uuid(),
  topicId: z.uuid(),
  deliveredVia: z.enum(agentKinds),
  status: z.enum(deliveryStatuses),
  copyText: z.string().describe("The whole message, so a person can always paste it themselves."),
  createdAt: timestampSchema,
  deliveredAt: timestampSchema.nullable(),
});

export const deliveriesSchema = z.object({ deliveries: z.array(deliverySchema) });

export type SendToAgent = z.infer<typeof sendToAgentSchema>;
export type Delivery = z.infer<typeof deliverySchema>;
