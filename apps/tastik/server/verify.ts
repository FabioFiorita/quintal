import type { OpenServer } from "../../../tooling/verify/test-server.ts";
import { openApiDocument } from "./src/app.ts";
import { createTestApp } from "./testing.ts";

export const open: OpenServer = async (origin) => {
  const server = await createTestApp({ origin });
  return {
    ...server,
    document: openApiDocument(),
    sent: () => ({ ...server.sent(), roomEvents: server.roomEvents }),
    runJobs: () =>
      server.runJobs([
        { name: "customer-deletions", run: () => server.retryCustomerDeletions() },
        { name: "deleted-files", run: () => server.removeDeletedFiles() },
        { name: "expired-access", run: () => server.removeExpiredAccess() },
      ]),
    aiAnswers: server.ai.answer,
  };
};
