import type { AppUpdateState, DesktopAppUpdates } from "@tastik/contracts/desktop";

export function desktopUpdates(first: AppUpdateState) {
  const listeners = new Set<(state: unknown) => void>();
  let state: unknown = first;
  const calls = { checks: 0, installs: 0 };
  const bridge: DesktopAppUpdates = {
    running: "5.0.0",
    read: async () => state,
    check: async () => {
      calls.checks += 1;
    },
    install: async () => {
      calls.installs += 1;
    },
    onState: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const send = (next: unknown) => {
    state = next;
    for (const listener of listeners) listener(next);
  };
  return { bridge, calls, send };
}
