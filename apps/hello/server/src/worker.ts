import { createApp } from "./app.ts";
import { greetingStore } from "./features/greetings/store.ts";

const app = createApp();

export default {
  fetch(request, env) {
    return app.fetch(request, {
      greetings: greetingStore(env.DB),
      newId: () => crypto.randomUUID(),
      now: () => new Date().toISOString(),
    });
  },
} satisfies ExportedHandler<Env>;
