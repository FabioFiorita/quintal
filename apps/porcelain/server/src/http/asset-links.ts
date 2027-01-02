import { OpenAPIHono } from "@hono/zod-openapi";
import { appIds } from "@porcelain/contracts";

export const assetLinksPath = "/.well-known/assetlinks.json";

const googlePlaySigningKeys = {
  upToAndroid16:
    "2E:2B:8A:F0:3B:82:FA:95:BD:9D:55:B6:8C:B5:64:9C:CD:54:24:AF:F9:E8:BF:3F:86:3C:21:05:D9:F2:CA:A2",
  android17Classical:
    "3A:23:6B:4B:D3:55:18:E1:93:88:C4:37:BA:9F:1B:FF:D7:6E:DC:D4:05:3D:0C:CD:1E:1D:13:32:DB:E9:97:D2",
  android17PostQuantum:
    "48:7A:24:CC:4F:E0:F5:45:E3:97:D2:42:AD:92:50:29:CB:66:97:FD:7C:8B:B1:C2:B2:56:41:86:4D:65:B8:37",
};

export const assetLinksRoute = new OpenAPIHono().get(assetLinksPath, (context) =>
  context.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: appIds.production,
        sha256_cert_fingerprints: Object.values(googlePlaySigningKeys),
      },
    },
  ]),
);
