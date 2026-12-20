import type { MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";

export interface SignedInDependencies {
  accountId: (request: Request) => Promise<string | null>;
  allowChange: (accountId: string) => Promise<boolean>;
}

export type AccountRefusal = "not_signed_in" | "too_many_changes";

export interface AccountVariables {
  accountId: string;
}

export interface AccountEnv {
  Bindings: SignedInDependencies;
  Variables: AccountVariables;
}

export function requireAccount<RouteEnv extends AccountEnv>(
  refuse: (code: AccountRefusal) => Error,
): MiddlewareHandler<RouteEnv> {
  const signedInOnly = createMiddleware<AccountEnv>(async (context, next) => {
    const { accountId, allowChange } = context.env;
    const signedIn = await accountId(context.req.raw);
    if (!signedIn) throw refuse("not_signed_in");
    if (context.req.method !== "GET" && !(await allowChange(signedIn))) {
      throw refuse("too_many_changes");
    }
    context.set("accountId", signedIn);
    await next();
  });
  return signedInOnly as MiddlewareHandler;
}
