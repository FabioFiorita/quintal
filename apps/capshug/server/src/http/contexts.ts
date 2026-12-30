import type { Context } from "hono";
import type { AchievementsContext } from "../features/achievements/domain.ts";
import type { DosesContext } from "../features/medicines/doses/domain.ts";
import type { ImportsContext } from "../features/imports/domain.ts";
import type { RhythmContext } from "../features/rhythm/domain.ts";
import type { CapshugEnv } from "./routes.ts";

export function achievementsContext(
  context: Context<CapshugEnv>,
  doses: DosesContext,
): AchievementsContext {
  return { ...doses, achievements: context.env.achievements };
}

export function rhythmContext(context: Context<CapshugEnv>, doses: DosesContext): RhythmContext {
  return { ...doses, rhythm: context.env.rhythm };
}

export function importsContext({
  env: { imports },
  var: { medicines },
}: Context<CapshugEnv>): ImportsContext {
  return { ...medicines, imports };
}
