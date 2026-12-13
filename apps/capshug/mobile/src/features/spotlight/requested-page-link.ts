import { appLink } from "../../../identity.ts";
import { appLinkTo } from "../../ui/index.ts";

export const requestedPageLink = (path: string) => appLinkTo(appLink, path);
