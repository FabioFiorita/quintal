import "./no-eval.ts";
import { createPorcelainClient, createPorcelainQueries } from "@porcelain/client";
import { createRoot } from "react-dom/client";
import { PorcelainWeb } from "./app.tsx";
import { startAppearance } from "./appearance.ts";
import {
  daemonAddress,
  door,
  keepToken,
  keptToken,
  returnToPage,
  takeFromAddress,
  usesCookie,
} from "./connection.ts";
import { desktop } from "./desktop.ts";

startAppearance();
document.documentElement.classList.toggle("titlebar-inset", desktop?.titleBar === "inset");

const code = door ? takeFromAddress("code") : undefined;
const given = door ? undefined : takeFromAddress("token");
if (given && !usesCookie && !desktop) keepToken(given);
const client = createPorcelainClient({
  address: daemonAddress,
  token: desktop ? await desktop.windowKey() : usesCookie ? undefined : keptToken(),
});
const linkRefused =
  given !== undefined &&
  usesCookie &&
  (await client.openSession(given).then(
    () => false,
    () => true,
  ));

if (code) await client.enter(code).then(returnToPage, () => undefined);

const root = document.getElementById("root");
if (!root) throw new Error("Porcelain needs a root element.");
createRoot(root).render(
  <PorcelainWeb
    client={client}
    queries={createPorcelainQueries()}
    linkRefused={linkRefused}
    cameThroughDoor={code !== undefined}
  />,
);
