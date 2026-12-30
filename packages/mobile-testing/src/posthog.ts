import { registerHooks } from "node:module";
import { vi } from "vitest";

const reactNativeStub = `export const Platform = { OS: "android", Version: 36, constants: { Release: "16" }, select: (choices) => choices.android ?? choices.default };
export const AppState = { currentState: "active", addEventListener: () => ({ remove() {} }) };
export const Dimensions = { get: () => ({ width: 320, height: 640 }) };`;
const applicationStub = `export const nativeApplicationVersion = "6.0.0";
export const nativeBuildVersion = "24";
export const applicationId = "com.example.app";
export const applicationName = "Example";`;
const stubs = new Map(
  [
    ["react-native", reactNativeStub],
    ["expo-application", applicationStub],
  ].map(([name = "", source = ""]) => [
    name,
    { url: `data:text/javascript,${encodeURIComponent(source)}`, source },
  ]),
);

export function stubReactNative() {
  return registerHooks({
    resolve(specifier, context, next) {
      const stub = stubs.get(specifier);
      if (stub) return { url: stub.url, format: "module", shortCircuit: true };
      return next(specifier, context);
    },
    load(url, context, next) {
      const stub = [...stubs.values()].find((known) => known.url === url);
      if (stub) return { format: "module", source: stub.source, shortCircuit: true };
      return next(url, context);
    },
  });
}

export interface SentEvent {
  distinct_id: string;
  event: string;
  uuid: string;
  options: Record<string, unknown>;
  properties: Record<string, unknown>;
}

export function recordPostHogBatches() {
  const batches: SentEvent[] = [];
  const paths: string[] = [];
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    paths.push(new URL(url).pathname);
    const { batch } = (await new Response(options.body).json()) as { batch: SentEvent[] };
    batches.push(...batch);
    return Response.json({
      results: Object.fromEntries(batch.map(({ uuid }) => [uuid, { result: "ok" }])),
    });
  });
  return { batches, paths };
}
