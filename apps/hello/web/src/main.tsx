import { createHelloClient } from "@hello/client";
import { createLocalHelloClient } from "@hello/client/local";
import { createHelloI18n } from "@hello/i18n";
import { createRoot } from "react-dom/client";
import { createHelloQueryClient, createHelloRouter, HelloWeb } from "./app.tsx";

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
    client={client}
    i18n={i18n}
    queryClient={createHelloQueryClient()}
    router={createHelloRouter()}
  />,
);
