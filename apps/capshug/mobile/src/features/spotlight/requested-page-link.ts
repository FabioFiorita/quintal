import { appLink } from "../../../identity.ts";
import { appLinkTo } from "../../ui/index.ts";

export const todayPage = "/(tabs)/(today)";

export const requestedPageLink = (path: string) => appLinkTo(appLink, path);
