import { translator } from "@porcelain/i18n";
import { startDesktop } from "@quintal/desktop/main";
import { identity } from "./identity.ts";
import { linkedPath } from "./links.ts";
import { startThisComputer } from "./this-computer.ts";

startDesktop({
  ...identity,
  size: { width: 1360, height: 860 },
  settingsPath: "/account?section=preferences",
  translator,
  linkedPath,
  content: (server) => ({
    "img-src": ["data:", server],
    "media-src": [server],
    "frame-src": [`${server}/api/shown/`],
  }),
  start: startThisComputer,
});
