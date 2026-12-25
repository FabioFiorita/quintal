import type { MiddlewareHandler } from "hono";
import { defineMiddleware } from "hono/handler";
import { AccountRefused } from "../../contracts/rules.ts";

export interface SignedInDependencies {
  accountId: (request: Request) => Promise<string | null>;
  allowChange: (accountId: string) => Promise<boolean>;
}

export interface AccountVariables {
  accountId: string;
}

export interface AccountEnv {
  Bindings: SignedInDependencies;
  Variables: AccountVariables;
}

export function requireAccount<RouteEnv extends AccountEnv>(): MiddlewareHandler<RouteEnv> {
  const signedInOnly = defineMiddleware<AccountEnv>(async (context, next) => {
    const { accountId, allowChange } = context.env;
    const signedIn = await accountId(context.req.raw);
    if (!signedIn) throw new AccountRefused("not_signed_in");
    if (context.req.method !== "GET" && !(await allowChange(signedIn))) {
      throw new AccountRefused("too_many_changes");
    }
    context.set("accountId", signedIn);
    await next();
  });
  return signedInOnly as MiddlewareHandler;
}
