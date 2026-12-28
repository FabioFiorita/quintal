import { z } from "zod";
import { keySchema, longTextSchema, timestampSchema } from "../shared.ts";
import { agentKinds, deliveryProblems, deliveryStatuses } from "../values.pure.ts";

export const sendToAgentSchema = z.object({
  claimIds: z
    .array(keySchema)
    .max(200)
    .optional()
    .describe("Every decision not sent yet when absent. An empty list sends the message alone."),
  commentIds: z
    .array(keySchema)
    .max(200)
    .optional()
    .describe("Every comment the agent hasn't got yet when claimIds is absent too."),
  message: longTextSchema.default(""),
});

export const deliverySchema = z.object({
  id: z.uuid(),
  topicId: z.uuid(),
  deliveredVia: z.enum(agentKinds),
  status: z.enum(deliveryStatuses),
  problem: z
    .enum(deliveryProblems)
    .optional()
    .describe("needs_approval: the agent's own session asks the person before it reads this."),
  copyText: z.string().describe("The whole message, so a person can always paste it themselves."),
  createdAt: timestampSchema,
  deliveredAt: timestampSchema.nullable(),
});

export const deliveriesSchema = z.object({ deliveries: z.array(deliverySchema) });

export type SendToAgent = z.infer<typeof sendToAgentSchema>;
export type Delivery = z.infer<typeof deliverySchema>;
