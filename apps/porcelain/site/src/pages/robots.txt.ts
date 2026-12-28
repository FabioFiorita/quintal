import type { APIRoute } from "astro";
import { robotsText } from "@quintal/landing/pages";
import { siteUrl } from "../site.ts";

export const GET: APIRoute = ({ site }) => new Response(robotsText(siteUrl(site)));
