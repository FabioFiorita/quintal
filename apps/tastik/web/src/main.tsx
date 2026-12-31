import { desktopShell } from "@quintal/desktop/web";
import { pickLocale } from "@quintal/i18n/locales";
import appVersion from "@tastik/contracts/app-version.json";
import { translator } from "@tastik/i18n";
import { createRoot } from "react-dom/client";
import { createTastikQueryClient, keepOffline, firstRunOnDevice } from "@tastik/client";
import { onlineManager } from "@tanstack/react-query";
import { createTastikRouter, TastikWeb } from "./app.tsx";
import { startClient } from "./client.ts";
import { followColorScheme } from "./color-scheme.ts";
import { startIntegrations } from "./integrations/startup.ts";

followColorScheme(document.documentElement, matchMedia("(prefers-color-scheme: dark)"));
const desktop = desktopShell(appVersion.version);
onlineManager.setOnline(navigator.onLine);

const locale = pickLocale(navigator.languages);
const { client, subscribe } = await startClient(desktop);
const checkout = desktop && new URL("/app/subscribe", desktop.server).href;
const integrations = await startIntegrations({ locale, onLocalPurchase: subscribe, checkout });
const queryClient = createTastikQueryClient(client);
const askedToUpdate = desktop ? [desktop.updateRequired.gate.whenRequired] : [];
await Promise.race([keepOffline(queryClient, localStorage), ...askedToUpdate]);
const router = createTastikRouter(integrations, locale, {
  client,
  queryClient,
  ...firstRunOnDevice(localStorage),
  leave: (address) => window.location.assign(address),
  signInInBrowser: desktop?.signInInBrowser,
  appUpdates: desktop?.appUpdates,
});

desktop?.onOpen((path) => void router.router.navigate({ href: path }));

router.reportUncaughtErrors();

if (import.meta.env.PROD && /^https?:$/.test(location.protocol) && "serviceWorker" in navigator) {
  void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
}

const root = document.getElementById("root");
if (!root) throw new Error("Tastik needs a root element.");
document.documentElement.lang = locale;
document.title = translator(locale)("app.title");
createRoot(root).render(
  <TastikWeb
    client={client}
    integrations={integrations}
    locale={locale}
    queryClient={queryClient}
    router={router}
    updateRequired={desktop?.updateRequired}
  />,
);
