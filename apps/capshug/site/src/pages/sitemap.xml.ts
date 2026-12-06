import type { APIRoute } from "astro";
import { sitemapXml } from "../features/for-assistants/llms.ts";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) => new Response(sitemapXml(siteUrl(site)));
