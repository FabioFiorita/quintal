import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import type { Reader } from "./reader.ts";
import { account, session, twoFactor, user, verification } from "./tables.ts";

export function accountStore(binding: AnyD1Database) {
  return drizzleAdapter(drizzle(binding), {
    provider: "sqlite",
    schema: { user, session, account, verification, twoFactor },
  });
}

export async function rememberReader(binding: AnyD1Database, accountId: string, reader: Reader) {
  await drizzle(binding).update(user).set(reader).where(eq(user.id, accountId));
}
