import { z } from "zod";
import { commitShaSchema, keySchema, repoFileSchema } from "../shared.ts";

const open = z.object({ porcelain: z.literal("open") });

export const explainerMessageSchema = z.union([
  open.extend({ claim: keySchema }),
  open.extend({ commit: commitShaSchema, path: repoFileSchema.optional() }),
  open.extend({
    path: repoFileSchema,
    startLine: z.int().min(1).optional(),
    endLine: z.int().min(1).optional(),
  }),
]);

export type ExplainerMessage = z.infer<typeof explainerMessageSchema>;

export interface ExplainerTheme {
  readonly porcelain: "theme";
  readonly theme: "light" | "dark";
}
