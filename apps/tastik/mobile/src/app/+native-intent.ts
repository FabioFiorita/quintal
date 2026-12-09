import { appLink } from "@tastik/contracts";
import { claimedWebLinks } from "../features/web-links/claimed.ts";
import { keepPlaceOnAppLink } from "../ui/index.ts";

export const redirectSystemPath = keepPlaceOnAppLink(appLink, claimedWebLinks);
