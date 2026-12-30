import "./no-eval.ts";
import { createPorcelainClient, createPorcelainQueries } from "@porcelain/client";
import { createRoot } from "react-dom/client";
import { PorcelainWeb } from "./app.tsx";
import { startAppearance } from "./appearance.ts";

startAppearance();

const root = document.getElementById("root");
if (!root) throw new Error("Porcelain needs a root element.");
createRoot(root).render(
  <PorcelainWeb
    client={createPorcelainClient(window.location.origin)}
    queries={createPorcelainQueries()}
  />,
);
