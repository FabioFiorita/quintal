import { createApp } from "./app.ts";

const app = createApp();

export default {
  fetch(request) {
    return app.fetch(request);
  },
} satisfies ExportedHandler<Env>;
