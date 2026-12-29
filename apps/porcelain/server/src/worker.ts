import { accountWorker } from "@quintal/server/worker";
import { createApp } from "./app.ts";
import { hostingFrom } from "./hosting.ts";
import { porcelain } from "./product.ts";
import { cloudServices } from "./services.ts";

export default accountWorker(porcelain, {
  app: createApp(),
  dependencies: (env: Env) => cloudServices(env.DB, hostingFrom(env)),
}) satisfies ExportedHandler<Env>;
