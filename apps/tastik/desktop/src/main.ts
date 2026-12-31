import { startDesktop } from "@quintal/desktop/main";
import { translator } from "@tastik/i18n";
import { identity } from "./identity.ts";
import { linkedPath } from "./links.ts";

startDesktop({
  ...identity,
  size: { width: 1100, height: 760 },
  settingsPath: "/account",
  translator,
  linkedPath,
  content: () => ({ "connect-src": ["https://api.revenuecat.com"] }),
});
