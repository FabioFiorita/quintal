import "./no-eval.ts";
import { createPorcelainClient, createPorcelainQueries } from "@porcelain/client";
import { pickLocale } from "@quintal/i18n/locales";
import { createRoot } from "react-dom/client";
import { PorcelainWeb } from "./app.tsx";
import { startAppearance } from "./appearance.ts";
import {
  daemonAddress,
  keepToken,
  keptToken,
  takeTokenFromAddress,
  usesCookie,
} from "./connection.ts";

startAppearance();

const given = takeTokenFromAddress();
if (given && !usesCookie) keepToken(given);
const client = createPorcelainClient({
  address: daemonAddress,
  token: usesCookie ? undefined : keptToken(),
});
const linkRefused =
  given !== undefined &&
  usesCookie &&
  (await client.openSession(given).then(
    () => false,
    () => true,
  ));

const locale = pickLocale(navigator.languages);
document.documentElement.lang = locale;
const root = document.getElementById("root");
if (!root) throw new Error("Porcelain needs a root element.");
createRoot(root).render(
  <PorcelainWeb
    client={client}
    queries={createPorcelainQueries()}
    locale={locale}
    linkRefused={linkRefused}
  />,
);
