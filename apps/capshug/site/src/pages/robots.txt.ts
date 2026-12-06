import type { APIRoute } from "astro";
import { robotsText } from "../features/for-assistants/llms.ts";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) => new Response(robotsText(siteUrl(site)));
