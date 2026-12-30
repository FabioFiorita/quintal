import { sandboxMiddleware, type Served } from "./middleware.ts";

export function serveSandboxes<About>(load: () => Promise<Served<About>>) {
  return {
    name: "quintal-sandboxes",
    configureServer(server: {
      middlewares: { use: (serve: ReturnType<typeof sandboxMiddleware>) => void };
    }) {
      server.middlewares.use(sandboxMiddleware(load));
    },
  };
}
