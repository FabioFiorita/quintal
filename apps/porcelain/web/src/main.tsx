import "./no-eval.ts";
import {
  createPorcelainClient,
  createPorcelainQueryClient,
  firstRunOnDevice,
} from "@porcelain/client";
import appVersion from "@porcelain/contracts/app-version.json";
import { desktopShell } from "@quintal/desktop/web";
import { createRoot } from "react-dom/client";
import { createPorcelainRouter, PorcelainWeb } from "./app.tsx";
import { startAppearance } from "./appearance.ts";
import { startIntegrations } from "./integrations/startup.ts";

startAppearance();
const desktop = desktopShell(appVersion.version);

const root = document.getElementById("root");
if (!root) throw new Error("Porcelain needs a root element.");
const client = createPorcelainClient(desktop?.server ?? window.location.origin, desktop?.reach);
if (desktop && import.meta.env.VITE_PORCELAIN_SAMPLES) {
  const { openStartingPoint } = await import("./development.ts");
  await openStartingPoint(desktop, client);
}
const queries = createPorcelainQueryClient(client);
const integrations = await startIntegrations();
const { router, reportUncaughtErrors } = createPorcelainRouter(integrations, {
  client,
  queries,
  ...firstRunOnDevice(localStorage),
  leave: (address) => window.location.assign(address),
  signInInBrowser: desktop?.signInInBrowser,
  appUpdates: desktop?.appUpdates,
});
desktop?.onOpen((path) => void router.navigate({ href: path }));
reportUncaughtErrors();
createRoot(root).render(
  <PorcelainWeb
    client={client}
    queries={queries}
    integrations={integrations}
    router={router}
    updateRequired={desktop?.updateRequired}
  />,
);
