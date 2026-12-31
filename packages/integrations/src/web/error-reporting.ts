import { z } from "zod";
import type { ErrorReporting } from "../error-reporting/reports.ts";

const places = ["screen", "window", "promise"] as const;

export function pageErrorSchema<const Screen extends string>(screens: readonly Screen[]) {
  const screen: z.ZodType<Screen | "unknown"> = z.literal([...screens, "unknown"]);
  return z.object({ where: z.enum(places), screen });
}

export type PageErrorReporting<Screen extends string> = ErrorReporting<{
  where: (typeof places)[number];
  screen: Screen | "unknown";
}>;
