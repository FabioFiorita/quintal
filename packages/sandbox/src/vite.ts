import { sandboxPath } from "./address.pure.ts";
import { sandboxesOnThread } from "./on-thread.ts";

export function serveSandboxes(file: string) {
  return {
    name: "quintal-sandboxes",
    apply: "serve" as const,
    async config() {
      const target = await sandboxesOnThread(file);
      return { server: { proxy: { "/api": { target, ws: true }, [sandboxPath]: { target } } } };
    },
  };
}
