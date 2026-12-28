import { accountWorker } from "@quintal/server/worker";
import { createApp } from "./app.ts";
import { porcelain } from "./product.ts";
import { porcelainStores } from "./stores.ts";

export default accountWorker(porcelain, {
  app: createApp(),
  dependencies: (env: Env) => porcelainStores(env.DB),
}) satisfies ExportedHandler<Env>;
