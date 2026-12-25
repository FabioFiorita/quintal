import type { EventAnalytics } from "@quintal/integrations/analytics";
import { phoneEventSchemas } from "@quintal/phone/events";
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
  list_created: z.object({ kind: z.enum(listKinds) }),
  invitation_sent: z.object({}),
  assistant_disconnected: z.object({}),
};

export type Analytics = EventAnalytics<typeof eventSchemas>;
