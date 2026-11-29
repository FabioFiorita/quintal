import { createHelloClient } from "@hello/client";
import { createLocalHelloClient } from "@hello/client/local";
import { createHelloI18n } from "@hello/i18n";
import { createRoot } from "react-dom/client";
import { createHelloQueryClient, createHelloRouter, HelloWeb } from "./app.tsx";

import { createLocalAnalytics } from "@hello/analytics/local";
import { browserPlatform } from "./integrations/platform/desktop.ts";
import { createDevelopmentPlatform } from "./integrations/platform/development.ts";

const posthogKey = import.meta.env.VITE_POSTHOG_KEY?.trim();
const localAnalytics = import.meta.env.DEV || import.meta.env.MODE === "desktop-development";
if (!localAnalytics && !posthogKey) {
  throw new Error("Set VITE_POSTHOG_KEY when building the production web app.");
}
declare global {
  interface Window {
    __helloAnalytics?: ReturnType<typeof createLocalAnalytics>["read"];
  }
}

async function startupAnalytics() {
  if (localAnalytics && !posthogKey) {
    const { analytics, read } = createLocalAnalytics();
    window.__helloAnalytics = read;
    return analytics;
  }
  return (await import("./integrations/analytics/posthog.ts")).createPostHogAnalytics(posthogKey);
}

const analytics = await startupAnalytics();

const platform =
  import.meta.env.DEV && import.meta.env.VITE_HELLO_PLATFORM === "desktop"
    ? createDevelopmentPlatform(window.location.search)
    : browserPlatform();
const mode = import.meta.env.VITE_HELLO_CLIENT;
const local = mode === "local" || (import.meta.env.DEV && mode !== "real");
const client = local
  ? createLocalHelloClient()
  : createHelloClient(new URL("/api", window.location.origin).href);
const root = document.getElementById("root");

if (!root) throw new Error("Hello needs a root element.");
const i18n = await createHelloI18n(navigator.languages);
document.documentElement.lang = i18n.language;
document.title = i18n.t("app.title");
createRoot(root).render(
  <HelloWeb
    analytics={analytics}
    client={client}
    i18n={i18n}
    platform={platform}
    queryClient={createHelloQueryClient()}
    router={createHelloRouter(analytics)}
  />,
);
