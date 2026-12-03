import { limits } from "@tastik/contracts";
import { createApp } from "./app.ts";
import { listStore } from "./features/lists/store.ts";

const app = createApp();

export default {
  fetch(request, env) {
    return app.fetch(request, {
      lists: listStore(env.DB),
      newId: () => crypto.randomUUID(),
      now: () => new Date().toISOString(),
      accountId: async () => null,
      limits,
    });
  },
} satisfies ExportedHandler<Env>;
