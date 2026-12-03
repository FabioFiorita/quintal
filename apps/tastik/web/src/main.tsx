import { createLocalTastikClient } from "@tastik/client/local";
import { translator } from "@tastik/i18n";
import { createRoot } from "react-dom/client";
import { createTastikQueryClient, createTastikRouter, TastikWeb } from "./app.tsx";
import { startIntegrations } from "./integrations/startup.ts";
import { preferredLocale } from "./language.tsx";

const integrations = await startIntegrations();
const locale = preferredLocale(navigator.languages);
const router = createTastikRouter(integrations, locale);

window.addEventListener("error", (event) =>
  integrations.reporting.report(event.error ?? event.message, {
    where: "window",
    screen: router.screen(),
  }),
);
window.addEventListener("unhandledrejection", (event) =>
  integrations.reporting.report(event.reason, { where: "promise", screen: router.screen() }),
);

const root = document.getElementById("root");
if (!root) throw new Error("Tastik needs a root element.");
document.documentElement.lang = locale;
document.title = translator(locale)("app.title");
createRoot(root).render(
  <TastikWeb
    client={createLocalTastikClient()}
    integrations={integrations}
    locale={locale}
    queryClient={createTastikQueryClient()}
    router={router}
  />,
);
