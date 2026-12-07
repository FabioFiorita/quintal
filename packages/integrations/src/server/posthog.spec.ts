import { describe, expect, test } from "vitest";
import { createPostHogServerErrorReporting } from "./posthog.ts";
import { testServerErrorReporting } from "./suite/index.ts";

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

describe("PostHog server error reporting", () => {
  testServerErrorReporting(() => {
    const { reporting, sent, settled } = recordPostHog();
    return {
      reporting,
      read: async () => {
        await settled();
        return sent.map(({ properties }) => {
          const [exception, ...causes] = properties["$exception_list"] as { type: string }[];
          return {
            type: exception?.type,
            causes: causes.map(({ type }) => type),
            where: properties["where"],
            task: properties["task"],
          };
        });
      },
      sent: async () => {
        await settled();
        return JSON.stringify(sent);
      },
    };
  });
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
  const sentFor = (task: string) => sent.find(({ properties }) => properties["task"] === task);
  const first = sentFor("POST /api/medicines");
  const second = sentFor("reminders");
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
  expect(JSON.stringify(first?.properties["$exception_list"])).not.toContain("example.test");
  expect(first?.distinct_id).not.toBe(second?.distinct_id);
});

test("keeps the stack frames that show where the error was thrown", async () => {
  const { reporting, sent, settled } = recordPostHog();
  function saveStock() {
    return new Error("Ana's stock");
  }
  reporting.report(saveStock(), { where: "job", task: "doses" });
  await settled();
  const [exception] = (sent[0]?.properties["$exception_list"] ?? []) as {
    type: string;
    value?: string;
    stacktrace: { frames: { function: string; filename: string; lineno: number }[] };
  }[];
  expect(exception?.type).toBe("Error");
  expect(exception).not.toHaveProperty("value");
  const thrownAt = exception?.stacktrace.frames.find((frame) => frame.function === "saveStock");
  expect(thrownAt?.filename).toContain("posthog.spec.ts");
  expect(thrownAt?.lineno).toBeGreaterThan(0);
});
