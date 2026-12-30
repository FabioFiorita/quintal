import type { ApiDocument } from "./api-routes.ts";

/** The pretend store a product with subscriptions has in its tests. */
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

/** A product's own test server, with the real routes, rules and database schema. */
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
  /** What the server sent out through each pretend service, such as emails and pushes. */
  sent(): Readonly<Record<string, readonly unknown[]>>;
  /** Runs what the product's schedule runs. */
  readonly runJobs?: () => Promise<unknown>;
  readonly store?: PretendStore;
  /** Queues the pretend model's next answer. */
  readonly aiAnswers?: (answer: unknown) => void;
}

/** Opens a product's test server for a verify run at an address. Each server's verify.ts exports one. */
export type OpenServer = (origin: string) => Promise<TestServer>;
