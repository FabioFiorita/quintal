import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { GreetingStore } from "./domain.ts";
import { greetings } from "./tables.ts";

export function greetingStore(binding: D1Database): GreetingStore {
  const db = drizzle(binding);
  const { id, name, message, createdAt, sequence } = greetings;
  return {
    async insert(greeting) {
      await db.insert(greetings).values(greeting);
    },
    async newest(limit) {
      return db
        .select({ id, name, message, createdAt })
        .from(greetings)
        .orderBy(desc(createdAt), desc(sequence))
        .limit(limit);
    },
  };
}
