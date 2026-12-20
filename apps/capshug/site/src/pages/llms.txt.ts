import type { APIRoute } from "astro";
import { assistantSummary } from "../features/for-assistants/llms.ts";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) => new Response(assistantSummary(siteUrl(site)));
