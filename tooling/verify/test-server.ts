import type { ApiDocument } from "./api-routes.ts";

export interface PretendStore {
  subscribeEveryone: boolean;
  unreachable: boolean;
  subscribe(
    accountId: string,
    expiresAt: string | null,
    store?: "app_store",
    trialing?: boolean,
    plan?: "yearly" | "monthly",
  ): void;
  end(accountId: string): void;
}

export interface TestServer {
  fetch(request: Request): Promise<Response>;
  readonly document: ApiDocument;
  readonly db: {
    prepare(sql: string): {
      all(): Promise<{ results: unknown[]; meta: { changes: number } }>;
    };
  };
  reset(): Promise<unknown>;
  dispose(): Promise<unknown>;
  sent(): Readonly<Record<string, readonly unknown[]>>;
  readonly runJobs?: () => Promise<unknown>;
  readonly store?: PretendStore;
  readonly aiAnswers?: (answer: unknown) => void;
}

export type OpenServer = (origin: string) => Promise<TestServer>;
