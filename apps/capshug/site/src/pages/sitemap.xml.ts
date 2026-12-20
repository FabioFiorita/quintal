import type { APIRoute } from "astro";
import { sitemapXml } from "@quintal/landing/pages";
import { sitePages, sitePath } from "@capshug/i18n/site";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) =>
  new Response(sitemapXml(siteUrl(site), { pages: sitePages, path: sitePath }));
