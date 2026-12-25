import type { Context, Env, ErrorHandler } from "hono";
import { CodedError } from "../../contracts/rules.ts";
import { requestTask } from "./task.ts";

export function answerErrors<RouteEnv extends Env>(
  report: (error: Error, task: string, context: Context<RouteEnv>) => void,
): ErrorHandler<RouteEnv> {
  return (error, context) => {
    const refused = error instanceof CodedError ? error : undefined;
    if (!refused || refused.isReported) report(error, requestTask(context), context);
    if (!refused) throw error;
    return context.json(refused.body, refused.status, refused.headers);
  };
}
