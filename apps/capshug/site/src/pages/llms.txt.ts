import type { APIRoute } from "astro";
import { llmsText } from "../features/for-assistants/llms.ts";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) => new Response(llmsText(siteUrl(site)));
