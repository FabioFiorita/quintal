import type { cloudErrorSchema, daemonErrorSchema } from "@porcelain/contracts";
import { appClient, type AccountFailureCode } from "@quintal/auth/client";
import type { z } from "zod";
import type { PorcelainClient } from "./client.ts";

type Refusal =
  | z.infer<typeof daemonErrorSchema>
  | z.infer<typeof cloudErrorSchema>
  | { error: AccountFailureCode };

export const porcelain = appClient<PorcelainClient, Refusal>()({
  name: "Porcelain",
  appPath: "/app",
  offlineQueries: {
    asks: null,
    "can pull": null,
    code: null,
    commit: null,
    computers: null,
    link: null,
    machine: null,
    media: null,
    news: null,
    "pattern file": null,
    patterns: null,
    phone: null,
    projects: null,
    settings: null,
    "thread starter": null,
    topic: null,
    topics: null,
    unreviewed: null,
  },
});

export const {
  change,
  ClientProvider: PorcelainClientProvider,
  prefix,
  query,
  refusal,
  refusedWith,
  useClient: usePorcelainClient,
} = porcelain;
