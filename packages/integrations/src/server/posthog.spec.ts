import { describe, expect, test } from "vitest";
import { testErrorReporting } from "../testing/index.ts";
import { createPostHogServerErrorReporting } from "./posthog.ts";

interface SentEvent {
  event: string;
  distinct_id: string;
  options?: Record<string, unknown>;
  properties: Record<string, unknown>;
}

async function received(init: RequestInit | undefined) {
  const request = new Request("https://posthog.test", { method: "POST", ...init });
  const gzipped = request.headers.get("content-encoding") === "gzip";
  const body = gzipped ? request.body?.pipeThrough(new DecompressionStream("gzip")) : request.body;
  return {
    authorization: request.headers.get("authorization"),
    body: (await new Response(body).json()) as { batch: SentEvent[] },
  };
}

function recordPostHog() {
  const sent: SentEvent[] = [];
  const pending: Promise<unknown>[] = [];
  const reporting = createPostHogServerErrorReporting("phc_server_contract_test", {
    host: "https://posthog.test",
    waitUntil: (work) => pending.push(work),
    fetch: async (_url, init) => {
      const { authorization, body } = await received(init);
      if (authorization === "Bearer phc_server_contract_test") sent.push(...body.batch);
      return Response.json({ results: {} });
    },
  });
  return { reporting, sent, settled: () => Promise.all(pending) };
}

const serverContexts = [
  { where: "request", task: "GET /api/medicines/:id" },
  { where: "job", task: "doses" },
] as const;

describe("PostHog server error reporting", () => {
  testErrorReporting(() => {
    const { reporting, sent } = recordPostHog();
    return {
      reporting,
      read: () =>
        sent.map(({ properties }) => {
          const [exception] = properties["$exception_list"] as { value: string }[];
          return {
            message: exception?.value,
            where: properties["where"],
            task: properties["task"],
          };
        }),
    };
  }, serverContexts);
});

test("each report waits until it is sent, so the Worker doesn't stop before it leaves", async () => {
  const { reporting, sent, settled } = recordPostHog();
  reporting.report(new Error("D1 is down"), { where: "job", task: "doses" });
  await settled();
  expect(sent).toHaveLength(1);
});

test("sends no person, address or request detail, only the exception and where it happened", async () => {
  const { reporting, sent, settled } = recordPostHog();
  reporting.report(
    new Error("Fetching https://api.example.test/v1/users?email=ana@example.test failed"),
    {
      where: "request",
      task: "POST /api/medicines",
    },
  );
  reporting.report(new Error("second"), { where: "job", task: "reminders" });
  await settled();
  const [first, second] = sent;
  expect(first?.event).toBe("$exception");
  expect(Object.keys(first?.properties ?? {}).toSorted()).toEqual(
    [
      "$exception_list",
      "$exception_level",
      "$geoip_disable",
      "$lib",
      "$lib_version",
      "task",
      "where",
    ].toSorted(),
  );
  expect(first?.properties["$geoip_disable"]).toBe(true);
  expect(first?.options).toEqual({ process_person_profile: false });
  expect(JSON.stringify(first?.properties["$exception_list"])).not.toContain("ana@example.test");
  expect(JSON.stringify(first?.properties["$exception_list"])).toContain(
    "https://api.example.test/v1/users",
  );
  expect(first?.distinct_id).not.toBe(second?.distinct_id);
});
