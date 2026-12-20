import type { APIRoute } from "astro";
import { markdownPages } from "@quintal/landing/pages";
import type { Locale } from "@capshug/i18n";
import { homePage } from "../features/for-assistants/pages.ts";
import { siteUrl } from "../site.ts";

export const getStaticPaths = markdownPages;

export const GET: APIRoute = ({ props, site }) =>
  new Response(homePage((props as { locale: Locale }).locale, siteUrl(site)), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
