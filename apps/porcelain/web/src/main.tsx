import "./no-eval.ts";
import {
  createPorcelainClient,
  createPorcelainQueryClient,
  firstRunOnDevice,
} from "@porcelain/client";
import { createRoot } from "react-dom/client";
import { createPorcelainRouter, PorcelainWeb } from "./app.tsx";
import { startAppearance } from "./appearance.ts";
import { startIntegrations } from "./integrations/startup.ts";

startAppearance();

const root = document.getElementById("root");
if (!root) throw new Error("Porcelain needs a root element.");
const client = createPorcelainClient(window.location.origin);
const queries = createPorcelainQueryClient(client);
const integrations = await startIntegrations();
const { router, reportUncaughtErrors } = createPorcelainRouter(integrations, {
  client,
  queries,
  ...firstRunOnDevice(localStorage),
});
reportUncaughtErrors();
createRoot(root).render(
  <PorcelainWeb client={client} queries={queries} integrations={integrations} router={router} />,
);
