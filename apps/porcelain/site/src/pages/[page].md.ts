import type { APIRoute, InferGetStaticPropsType } from "astro";
import { markdownPages } from "@quintal/landing/pages";
import { homePage } from "../features/for-assistants/pages.ts";
import { siteUrl } from "../site.ts";

export const getStaticPaths = markdownPages;

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = ({ props, site }) =>
  new Response(homePage(props.locale, siteUrl(site)), {
    headers: { "content-type": "text/markdown; charset=utf-8" },
  });
