import { z } from "zod";

export const invitedSearch = z.object({ invited: z.literal(1).optional().catch(undefined) });
