import { badgeTargets, type Badge } from "@capshug/contracts";
import type { Context } from "hono";
import type { DosesContext } from "../../doses/domain.ts";
import type { MedicinesEnv } from "../../medicines/routes/shared.ts";
import type { AchievementsContext } from "../domain.ts";

export function achievementsContext(
  context: Context<MedicinesEnv>,
  doses: DosesContext,
): AchievementsContext<Badge> {
  return { ...doses, achievements: context.env.achievements, badgeTargets };
}
