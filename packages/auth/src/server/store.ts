import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import { account, session, twoFactor, user, verification } from "./tables.ts";

export function accountStore(binding: AnyD1Database) {
  return drizzleAdapter(drizzle(binding), {
    provider: "sqlite",
    schema: { user, session, account, verification, twoFactor },
  });
}
