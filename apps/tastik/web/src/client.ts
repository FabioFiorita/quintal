import { createTastikClient, type TastikClient } from "@tastik/client";

declare global {
  interface Window {
    __tastikSignInCode?: (email: string) => string | undefined;
  }
}

export async function startClient(): Promise<TastikClient> {
  if (import.meta.env.VITE_TASTIK_API === "local" || import.meta.env.DEV) {
    const { createLocalTastikClient } = await import("@tastik/client/local");
    const client = createLocalTastikClient();
    window.__tastikSignInCode = client.lastCode;
    return client;
  }
  return createTastikClient(window.location.origin);
}
