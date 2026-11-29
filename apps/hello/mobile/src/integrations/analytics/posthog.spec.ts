import { registerHooks } from "node:module";
import { gunzipSync } from "node:zlib";
import { testAnalytics } from "@hello/analytics/testing";
import { afterAll, afterEach, expect, test, vi } from "vitest";

// PostHog is CommonJS. Stub the device globals at Node resolution so the real
// SDK can run here without starting React Native.
const native = `export const Platform = { OS: "android" };
export const AppState = { currentState: "active", addEventListener: () => ({ remove() {} }) };
export const Dimensions = { get: () => ({ width: 320, height: 640 }) };`;
const nativeUrl = `data:text/javascript,${encodeURIComponent(native)}`;
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "react-native") {
      return {
        url: nativeUrl,
        format: "module",
        shortCircuit: true,
      };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url === nativeUrl) {
      return { format: "module", source: native, shortCircuit: true };
    }
    return next(url, context);
  },
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
afterAll(() => hook.deregister());

testAnalytics(async () => {
  const batches: { event: string; properties: Record<string, unknown> }[] = [];
  const paths: string[] = [];
  vi.stubGlobal("__DEV__", true);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", "phc_mobile_contract_test");
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    paths.push(new URL(url).pathname);
    const body = new Response(options.body);
    const payload =
      new Headers(options.headers).get("content-encoding") === "gzip"
        ? gunzipSync(new Uint8Array(await body.arrayBuffer())).toString()
        : await body.text();
    batches.push(...JSON.parse(payload).batch);
    return Response.json({});
  });
  const { startupAnalytics } = await import("./startup.ts");
  return {
    analytics: startupAnalytics(),
    read: () => {
      expect(paths.every((path) => path === "/batch/")).toBe(true);
      return batches.map(({ event, properties }) => {
        const { $geoip_disable, $process_person_profile, ...declared } = properties;
        expect($geoip_disable).toBe(true);
        expect($process_person_profile).toBe(false);
        return { event, properties: declared };
      });
    },
  };
});

test("requires a key in release mode before recording analytics", async () => {
  vi.stubGlobal("__DEV__", false);
  vi.stubEnv("EXPO_PUBLIC_POSTHOG_KEY", " ");
  const { startupAnalytics } = await import("./startup.ts");
  expect(startupAnalytics).toThrow("Set EXPO_PUBLIC_POSTHOG_KEY");
});
