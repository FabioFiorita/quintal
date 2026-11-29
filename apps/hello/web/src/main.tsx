import { createHelloClient } from "@hello/client";
import { createLocalHelloClient } from "@hello/client/local";
import { createRoot } from "react-dom/client";
import { createHelloQueryClient, createHelloRouter, HelloWeb } from "./app.tsx";

const mode = import.meta.env.VITE_HELLO_CLIENT;
const local = mode === "local" || (import.meta.env.DEV && mode !== "real");
const client = local
  ? createLocalHelloClient()
  : createHelloClient(new URL("/api", window.location.origin).href);
const root = document.getElementById("root");

if (!root) throw new Error("Hello needs a root element.");
createRoot(root).render(
  <HelloWeb client={client} queryClient={createHelloQueryClient()} router={createHelloRouter()} />,
);
