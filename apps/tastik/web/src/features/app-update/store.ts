import {
  appUpdateStateSchema,
  type AppUpdateState,
  type DesktopAppUpdates,
} from "@tastik/contracts/desktop";

export type AppUpdateStore = ReturnType<typeof appUpdateStore>;

export function appUpdateStore(bridge: DesktopAppUpdates) {
  let state: AppUpdateState = { status: "idle" };
  const listeners = new Set<() => void>();
  const checkIfStale = () => {
    if (listeners.size > 0 && (state.status === "idle" || state.status === "current")) {
      void bridge.check();
    }
  };
  const receive = (value: unknown) => {
    const parsed = appUpdateStateSchema.safeParse(value);
    if (!parsed.success) return;
    state = parsed.data;
    for (const listener of listeners) listener();
  };
  bridge.onState(receive);
  const ready = bridge.read().then(receive);
  return {
    running: bridge.running,
    state: () => state,
    subscribe: (listener: () => void) => {
      const opening = listeners.size === 0;
      listeners.add(listener);
      if (opening) void ready.then(checkIfStale);
      return () => listeners.delete(listener);
    },
    check: () => bridge.check(),
    install: () => bridge.install(),
  };
}
