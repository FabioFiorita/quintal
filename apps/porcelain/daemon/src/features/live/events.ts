import type { LiveEvent } from "@porcelain/contracts";

export type EventHub = ReturnType<typeof createEventHub>;

export function createEventHub() {
  const listeners = new Set<(event: LiveEvent) => void>();
  return {
    publish: (event: LiveEvent) => {
      for (const listener of listeners) listener(event);
    },
    subscribe: (listener: (event: LiveEvent) => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
