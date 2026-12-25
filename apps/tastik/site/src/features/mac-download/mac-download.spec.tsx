import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { MacDownloadView, type MacDownloadState } from "./mac-download.tsx";

const url =
  "https://github.com/FabioFiorita/quintal/releases/download/tastik-v5.1.0/Tastik-5.1.0-arm64.dmg";

function page(state: MacDownloadState, locale: "en" | "pt-BR" = "en") {
  const html = renderToStaticMarkup(
    <MacDownloadView locale={locale} state={state} retry={() => undefined} />,
  );
  const links = [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, text]) => ({ href, text: text?.replace(/<[^>]+>/g, "") }),
  );
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ")
    .trim();
  return { text, links };
}

describe("the Mac download page", () => {
  test("offers the newest Mac file by its version", () => {
    const { text, links } = page({ status: "found", download: { version: "5.1.0", url } });
    expect(links).toEqual([{ href: url, text: "Download Tastik 5.1.0" }]);
    expect(text).toContain("For Macs with Apple silicon.");
  });
});
