import type { LiveEvent } from "@porcelain/contracts";

export type EventHub = ReturnType<typeof createEventHub>;

export function createEventHub() {
  const listeners = new Map<(event: LiveEvent) => void, string | undefined>();
  const leaving = new Set<(topicId: string) => void>();
  return {
    publish: (event: LiveEvent) => {
      for (const listener of listeners.keys()) listener(event);
    },
    subscribe: (listener: (event: LiveEvent) => void, openTopic?: string) => {
      listeners.set(listener, openTopic);
      return () => {
        listeners.delete(listener);
        if (openTopic !== undefined) for (const tell of leaving) tell(openTopic);
      };
    },
    isOpen: (topicId: string) => [...listeners.values()].includes(topicId),
    whenLeft: (tell: (topicId: string) => void) => {
      leaving.add(tell);
      return () => void leaving.delete(tell);
    },
  };
}
