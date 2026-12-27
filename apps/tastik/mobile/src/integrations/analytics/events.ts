import type { EventAnalytics } from "@quintal/integrations/analytics";
import { phoneEventSchemas } from "@quintal/phone/events";
import { aiFeatures } from "@tastik/client";
import { listKinds } from "@tastik/contracts";
import { z } from "zod";

export const eventSchemas = {
  ...phoneEventSchemas([
    "lists",
    "search",
    "list",
    "new-list",
    "edit-list",
    "edit-item",
    "organize",
    "tags",
    "members",
  ]),
  list_created: z.object({
    kind: z.enum(listKinds),
    created_via: z.enum(["manual", "describe", "siri"]),
  }),
  ai_used: z.object({ feature: z.enum(aiFeatures) }),
  shortcut_used: z.object({ via: z.enum(["widget", "siri"]) }),
  invitation_sent: z.object({}),
  assistant_disconnected: z.object({}),
};

export type Analytics = EventAnalytics<typeof eventSchemas>;
