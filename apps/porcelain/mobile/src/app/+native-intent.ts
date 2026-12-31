import identity from "../../identity.json";
import { claimedWebLinks } from "../features/web-links/claimed.ts";
import { keepPlaceOnAppLink } from "../ui/index.ts";

const variant =
  process.env.EXPO_PUBLIC_PORCELAIN_VARIANT === "development" ? "development" : "production";

export const redirectSystemPath = keepPlaceOnAppLink(
  `${identity[variant].scheme}://`,
  claimedWebLinks,
);
