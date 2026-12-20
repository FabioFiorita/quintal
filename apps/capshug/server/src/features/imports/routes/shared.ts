import type { Badge } from "@capshug/contracts";
import type { Context } from "hono";
import type { MedicinesEnv } from "../../medicines/routes/shared.ts";
import type { ImportsContext } from "../domain.ts";

export function importsContext({
  env: { imports },
  var: { medicines },
}: Context<MedicinesEnv>): ImportsContext<Badge> {
  return { ...medicines, imports };
}
