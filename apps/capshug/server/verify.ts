import type { OpenServer } from "../../../tooling/verify/test-server.ts";
import { openApiDocument } from "./src/app.ts";
import { createTestApp } from "./testing.ts";

export const open: OpenServer = async (origin) => {
  const server = await createTestApp({ origin });
  return {
    ...server,
    document: openApiDocument(),
    sent: () => ({ ...server.sent(), pushes: server.push.sent }),
    runJobs: () => server.runJob(),
    aiAnswers: server.ai.answer,
  };
};
