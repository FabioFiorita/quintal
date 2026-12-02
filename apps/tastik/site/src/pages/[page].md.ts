import type { APIRoute } from "astro";
import { locales, type Locale } from "../copy.ts";
import { homeMarkdown } from "../features/for-assistants/pages.ts";
import { siteUrl } from "../site.ts";

export function getStaticPaths() {
  return locales.map((locale) => ({
    params: { page: locale === "en" ? "index" : locale },
    props: { locale },
  }));
}

export const GET: APIRoute = ({ props, site }) =>
  new Response(homeMarkdown((props as { locale: Locale }).locale, siteUrl(site)), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
