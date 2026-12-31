import { scheme } from "../../identity.json";
import { claimedWebLinks } from "../features/web-links/claimed.ts";
import { keepPlaceOnAppLink } from "../ui/index.ts";

export const redirectSystemPath = keepPlaceOnAppLink(`${scheme}://`, claimedWebLinks);
