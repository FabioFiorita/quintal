import { appLink } from "@capshug/contracts";
import { appLinkTo } from "../../ui/index.ts";

export const requestedPageLink = (path: string) => appLinkTo(appLink, path);
