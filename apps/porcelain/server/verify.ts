import type { OpenServer } from "../../../tooling/verify/test-server.ts";
import { openApiDocument } from "./src/app.ts";
import { pretendCloudflare, testApp } from "./testing.ts";

export const open: OpenServer = async (origin) => {
  const { hosting, tunnels } = pretendCloudflare();
  const server = await testApp(origin, hosting);
  return {
    ...server,
    document: openApiDocument(),
    sent: () => ({ ...server.sent(), tunnels: [...tunnels.values()] }),
  };
};
