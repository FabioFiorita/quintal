import { OpenAPIHono } from "@hono/zod-openapi";
import { appIds } from "@porcelain/contracts";

export const assetLinksPath = "/.well-known/assetlinks.json";

const googlePlaySigningKey =
  "2E:2B:8A:F0:3B:82:FA:95:BD:9D:55:B6:8C:B5:64:9C:CD:54:24:AF:F9:E8:BF:3F:86:3C:21:05:D9:F2:CA:A2";

export const assetLinksRoute = new OpenAPIHono().get(assetLinksPath, (context) =>
  context.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: appIds.production,
        sha256_cert_fingerprints: [googlePlaySigningKey],
      },
    },
  ]),
);
