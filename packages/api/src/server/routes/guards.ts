import type { OpenAPIHono } from "@hono/zod-openapi";
import type { Env, Handler, MiddlewareHandler } from "hono";

function guarded(guard: MiddlewareHandler, handler: Handler): Handler {
  return async (context, next) => {
    let answer: unknown;
    const refusal = await guard(context, async () => {
      answer = await handler(context, next);
    });
    return refusal ?? answer;
  };
}

export function guardedRoutes<RouteEnv extends Env>(
  routes: OpenAPIHono<RouteEnv>,
  guards: readonly MiddlewareHandler<RouteEnv>[],
): OpenAPIHono<RouteEnv> {
  const register = routes.openapi as (route: unknown, handler: Handler, hook: unknown) => unknown;
  const openapi = (route: unknown, handler: Handler, hook: unknown) =>
    register(
      route,
      (guards as readonly MiddlewareHandler[]).reduceRight<Handler>(
        (guardedHandler, guard) => guarded(guard, guardedHandler),
        handler,
      ),
      hook,
    );
  routes.openapi = openapi as typeof routes.openapi;
  return routes;
}
