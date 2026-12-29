import "../no-eval.ts";
import { createAccountClient, createAccountQueries } from "@porcelain/client/account";
import { createRoot } from "react-dom/client";
import { startAppearance } from "../appearance.ts";
import { AccountWeb } from "./app.tsx";

startAppearance();

const root = document.getElementById("root");
if (!root) throw new Error("Porcelain needs a root element.");
createRoot(root).render(
  <AccountWeb
    client={createAccountClient(window.location.origin)}
    queries={createAccountQueries()}
  />,
);
