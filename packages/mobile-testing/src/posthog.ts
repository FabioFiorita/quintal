import { registerHooks } from "node:module";
import { gunzipSync } from "node:zlib";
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
  properties: Record<string, unknown>;
}

export function recordPostHogBatches() {
  const batches: SentEvent[] = [];
  const paths: string[] = [];
  vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
    paths.push(new URL(url).pathname);
    const body = new Response(options.body);
    const payload =
      new Headers(options.headers).get("content-encoding") === "gzip"
        ? gunzipSync(new Uint8Array(await body.arrayBuffer())).toString()
        : await body.text();
    batches.push(...(JSON.parse(payload) as { batch: SentEvent[] }).batch);
    return Response.json({});
  });
  return { batches, paths };
}
