import { expoPush } from "@quintal/integrations/server/push/expo";
import { accountWorker } from "@quintal/server/worker";
import { createApp } from "./app.ts";
import { hostingFrom } from "./hosting.ts";
import { porcelain } from "./product.ts";
import { cloudServices } from "./services.ts";

const worker = accountWorker(porcelain, {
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
});

export default {
  ...worker,
  fetch(request, env, context) {
    const { pathname, search } = new URL(request.url);
    if (pathname === "/" || pathname.startsWith("/topics/")) {
      return Response.redirect(`${env.ORIGIN}/app${pathname}${search}`, 302);
    }
    return worker.fetch(request, env, context);
  },
} satisfies ExportedHandler<Env>;
