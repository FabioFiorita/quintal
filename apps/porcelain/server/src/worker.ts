import { expoPush } from "@quintal/integrations/server/push/expo";
import { accountWorker } from "@quintal/server/worker";
import { createApp } from "./app.ts";
import { hostingFrom } from "./hosting.ts";
import { porcelain } from "./product.ts";
import { cloudServices } from "./services.ts";

export default accountWorker(porcelain, {
  app: createApp(),
  dependencies: (env: Env) =>
    cloudServices(
      env.DB,
      env.MEDIA,
      hostingFrom(env),
      env.BETTER_AUTH_SECRET,
      (...asked) => fetch(...asked),
      expoPush(),
    ),
}) satisfies ExportedHandler<Env>;
