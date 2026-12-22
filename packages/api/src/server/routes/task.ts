import type { Context } from "hono";
import { routePath } from "hono/route";

export function requestTask(context: Context) {
  return `${context.req.method} ${routePath(context)}`;
}
