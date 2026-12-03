import { createTastikClient, type TastikClient } from "@tastik/client";

declare global {
  interface Window {
    __tastikSignInCode?: (email: string) => string | undefined;
  }
}

export async function startClient(): Promise<{ client: TastikClient; subscribe?: () => void }> {
  const api = import.meta.env.VITE_TASTIK_API;
  if (api === "local" || (import.meta.env.DEV && api !== "http")) {
    const { createLocalTastikClient } = await import("@tastik/client/local");
    const client = createLocalTastikClient();
    window.__tastikSignInCode = client.lastCode;
    return { client, subscribe: client.subscribe };
  }
  return { client: createTastikClient(window.location.origin) };
}
