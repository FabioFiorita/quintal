import { useSyncExternalStore } from "react";
import { appUpdateRequiredSchema, appVersionHeader, isOpenPath } from "../contracts/app-version.ts";

export interface AppVersionGate {
  readonly fetch: typeof fetch;
  readonly subscribe: (listener: () => void) => () => void;
  readonly updateRequired: () => boolean;
  readonly whenRequired: Promise<void>;
}

async function asksForUpdate(response: Response) {
  if (response.status !== 426) return false;
  const body: unknown = await response
    .clone()
    .json()
    .catch(() => undefined);
  return appUpdateRequiredSchema.safeParse(body).success;
}

function heldUntilUpdated(signal: AbortSignal | null | undefined) {
  return new Promise<Response>((_resolve, reject) => {
    if (signal?.aborted) reject(signal.reason);
    signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

function pathOf(input: RequestInfo | URL) {
  const address = input instanceof Request ? input.url : String(input);
  return URL.parse(address, "http://app.invalid")?.pathname ?? "";
}

export function appVersionGate(
  version: string,
  {
    open = [],
    send = (input, init) => fetch(input, init),
  }: { open?: readonly string[]; send?: typeof fetch } = {},
): AppVersionGate {
  let required = false;
  const listeners = new Set<() => void>();
  let settleRequired = () => undefined as void;
  const whenRequired = new Promise<void>((resolve) => (settleRequired = resolve));
  return {
    fetch: async (input, init) => {
      const stays = isOpenPath(pathOf(input), open);
      if (required && !stays) return heldUntilUpdated(init?.signal);
      const headers = new Headers(init?.headers);
      headers.set(appVersionHeader, version);
      const response = await send(input, { ...init, headers });
      if (stays || !(await asksForUpdate(response))) return response;
      if (!required) {
        required = true;
        settleRequired();
        for (const listener of listeners) listener();
      }
      return heldUntilUpdated(init?.signal);
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    updateRequired: () => required,
    whenRequired,
  };
}

const neverRequired: AppVersionGate = {
  fetch: (input, init) => fetch(input, init),
  subscribe: () => () => undefined,
  updateRequired: () => false,
  whenRequired: new Promise<void>(() => undefined),
};

export function useUpdateRequired(gate: AppVersionGate = neverRequired) {
  return useSyncExternalStore(gate.subscribe, gate.updateRequired, gate.updateRequired);
}
