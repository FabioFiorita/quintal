import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { drizzle } from "drizzle-orm/d1";
import { account, session, twoFactor, user, verification } from "./tables.ts";

export function accountStore(binding: D1Database) {
  return drizzleAdapter(drizzle(binding), {
    provider: "sqlite",
    schema: { user, session, account, verification, twoFactor },
  });
}
