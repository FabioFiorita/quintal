import { createApp } from "./app.ts";

const app = createApp();

export default {
  fetch(request, env) {
    return app.fetch(request, env);
  },
} satisfies ExportedHandler<Env>;
