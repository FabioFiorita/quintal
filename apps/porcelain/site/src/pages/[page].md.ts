import { markdownPage, markdownPages } from "@quintal/landing/pages";
import { homePage } from "../features/for-assistants/pages.ts";
import { siteUrl } from "../site.ts";

export const getStaticPaths = markdownPages;
export const GET = markdownPage((locale, site) => homePage(locale, siteUrl(site)));
