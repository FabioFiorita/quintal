import { socialProviders } from "@quintal/auth/contracts";
import { reportUncaughtPageErrors } from "@quintal/integrations/web/uncaught-errors";
import { onboardingOnDevice } from "@quintal/onboarding/client";
import { translator } from "@tastik/i18n";
import { createRoot } from "react-dom/client";
import {
  createTastikQueryClient,
  keepOffline,
  starterListOnDevice,
  tastikOnboarding,
} from "@tastik/client";
import { onlineManager } from "@tanstack/react-query";
import { createTastikRouter, TastikWeb } from "./app.tsx";
import { startClient } from "./client.ts";
import { appUpdateStore } from "./features/app-update/store.ts";
import { followColorScheme } from "./color-scheme.ts";
import { startIntegrations } from "./integrations/startup.ts";
import { preferredLocale } from "./language.tsx";

followColorScheme(document.documentElement, matchMedia("(prefers-color-scheme: dark)"));
document.documentElement.classList.toggle(
  "titlebar-inset",
  window.tastikDesktop?.titleBar === "inset",
);
onlineManager.setOnline(navigator.onLine);

const locale = preferredLocale(navigator.languages);
const { client, subscribe, keepsData, checkout, versionGate } = await startClient();
const integrations = await startIntegrations({ locale, onLocalPurchase: subscribe, checkout });
const queryClient = createTastikQueryClient(client);
const askedToUpdate = versionGate ? [versionGate.whenRequired] : [];
if (keepsData) await Promise.race([keepOffline(queryClient, localStorage), ...askedToUpdate]);
const onboarding = onboardingOnDevice(localStorage, tastikOnboarding);
const router = createTastikRouter(integrations, locale, {
  client,
  queryClient,
  onboarding,
  starterList: starterListOnDevice(localStorage),
  leave: (address) => window.location.assign(address),
  signInProviders: window.tastikDesktop && !window.tastikDesktop.signIn ? [] : socialProviders,
  signInInBrowser: window.tastikDesktop?.signIn,
  appUpdates: window.tastikDesktop && appUpdateStore(window.tastikDesktop.updates),
});

window.tastikDesktop?.onOpen((path) => void router.router.navigate({ href: path }));

reportUncaughtPageErrors((error, from) =>
  integrations.reporting.report(error, {
    where: from === "error" ? "window" : "promise",
    screen: router.screen(),
  }),
);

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
    updateRequired={
      versionGate && {
        gate: versionGate,
        openInBrowser: (url) => void window.open(url, "_blank", "noopener"),
      }
    }
  />,
);
