import { invitedQuery } from "@tastik/contracts";
import { z } from "zod";

export const invitedSearch = z.object({ invited: z.literal(1).optional().catch(undefined) });

export const invitedWelcome = `/welcome?${invitedQuery}`;
