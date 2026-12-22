import type { QueryClient } from "@tanstack/react-query";
import * as fc from "fast-check";
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from "vitest";
import type { Connection, Trip } from "./unreliable-network.ts";

export { unreliableNetwork, type Connection } from "./unreliable-network.ts";

export interface Moment<Step> {
  readonly step: Step;
  readonly trips: readonly Trip[];
  readonly wait: number;
}

export const storyBatches = process.env.RANDOM_STORIES
  ? [{ numRuns: Number(process.env.RANDOM_STORIES) }]
  : [1, 2, 3, 4, 5].map((seed) => ({ seed, numRuns: 4 }));

const trip: fc.Arbitrary<Trip> = fc.record({
  delivery: fc.constantFrom("answered", "answered", "request_lost", "answer_lost", "server_down"),
  latency: fc.constantFrom(10, 200, 3000),
});

export const connectionChange = fc.record({
  do: fc.constant("connect" as const),
  to: fc.constantFrom<Connection>("online", "offline", "no_internet"),
});

export function story<Step>(...steps: fc.Arbitrary<Step>[]): fc.Arbitrary<Moment<Step>[]> {
  return fc.array(
    fc.record({
      step: fc.oneof(...steps),
      trips: fc.array(trip, { maxLength: 4 }),
      wait: fc.constantFrom(20, 20, 100, 1000, 5000),
    }),
    { minLength: 1, maxLength: 10 },
  );
}

interface StoryServer {
  fetch(input: RequestInfo | URL, init?: RequestInit): Response | Promise<Response>;
  dispose(): Promise<void>;
}

export function storyWorld<Server extends StoryServer>(
  start: Date,
  open: (now: () => string) => Promise<Server>,
  prepare: (server: Server) => Promise<void>,
) {
  let server: Server | undefined;
  let answering = 0;

  const reachServer: typeof fetch = async (input, init) => {
    if (!server) throw new Error("The story's server isn't open yet.");
    answering += 1;
    try {
      return await server.fetch(input, init);
    } finally {
      answering -= 1;
    }
  };

  async function serverIdle() {
    do await new Promise((resolve) => setImmediate(resolve));
    while (answering > 0);
  }

  const now = () => vi.getMockedSystemTime()!.toISOString();

  function restart() {
    vi.clearAllTimers();
    vi.setSystemTime(start);
  }

  beforeAll(async () => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
      now: start,
    });
    server = await open(now);
    await prepare(server);
  });
  beforeEach(restart);
  afterEach(restart);
  afterAll(async () => {
    vi.useRealTimers();
    await server?.dispose();
  });

  return {
    now,
    reachServer,
    restart,
    serverIdle,
    async elapse(milliseconds: number) {
      const step = Math.max(10, milliseconds / 10);
      for (let passed = 0; passed < milliseconds; passed += step) {
        await vi.advanceTimersByTimeAsync(step);
        await serverIdle();
      }
    },
    async settled(queryClient: QueryClient) {
      let quiet = 0;
      for (let second = 0; second < 900 && quiet < 3; second += 1) {
        await vi.advanceTimersByTimeAsync(1000);
        await serverIdle();
        quiet = queryClient.isMutating() + queryClient.isFetching() === 0 ? quiet + 1 : 0;
      }
      expect(quiet, "the phone never finished sending").toBe(3);
    },
  };
}
