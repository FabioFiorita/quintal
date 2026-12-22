import { registerHooks } from "node:module";
import { vi } from "vitest";

const reactNativeStub = `export const Platform = { OS: "android" };
export const AppState = { currentState: "active", addEventListener: () => ({ remove() {} }) };
export const Dimensions = { get: () => ({ width: 320, height: 640 }) };`;
const nativeUrl = `data:text/javascript,${encodeURIComponent(reactNativeStub)}`;

export function stubReactNative() {
  return registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "react-native") {
        return { url: nativeUrl, format: "module", shortCircuit: true };
      }
      return next(specifier, context);
    },
    load(url, context, next) {
      if (url === nativeUrl) {
        return { format: "module", source: reactNativeStub, shortCircuit: true };
      }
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
