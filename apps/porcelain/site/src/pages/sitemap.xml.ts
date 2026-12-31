import type { APIRoute } from "astro";
import { sitemapXml } from "@quintal/landing/pages";
import { sitePages } from "@porcelain/i18n/site";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) => new Response(sitemapXml(siteUrl(site), sitePages));
