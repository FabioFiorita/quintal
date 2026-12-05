import type { AssistantStore } from "./domain.ts";

export function removeExpiredAccess(context: { store: AssistantStore; now(): string }) {
  return context.store.removeExpired(context.now());
}
