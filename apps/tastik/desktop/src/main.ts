import { startDesktop } from "@quintal/desktop/main";
import { translator } from "@tastik/i18n";
import { linkedPath } from "./links.ts";

startDesktop({
  product: "tastik",
  size: { width: 1100, height: 760 },
  settingsPath: "/account",
  translator,
  linkedPath,
  content: () => ({ "connect-src": ["https://api.revenuecat.com"] }),
});
