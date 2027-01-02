import { z } from "zod";
import { outputOf } from "./run.ts";

export const timeout = 30_000;

export async function threadsListed<Thread>(folder: string, schema: z.ZodType<Thread>) {
  const list = ["thread", "list", "--project", folder, "--json"];
  const listed = await outputOf("t3", list, { cwd: folder, timeout });
  return z.array(schema).safeParse(JSON.parse(listed || "[]")).data ?? [];
}
