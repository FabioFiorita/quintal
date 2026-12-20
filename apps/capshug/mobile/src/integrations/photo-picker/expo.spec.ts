import { beforeEach, describe, vi } from "vitest";
import { createExpoPhotos } from "./expo.ts";
import type { LocalPick } from "./local.ts";
import type { PhotoSource } from "./photos.ts";
import { testPhotoPicker } from "./testing.ts";

const device = vi.hoisted(() => ({
  queue: new Map<string, unknown[]>(),
  cameraAllowed: true,
  options: [] as unknown[],
}));

function next(source: string, options: unknown) {
  device.options.push(options);
  const picked = device.queue.get(source)?.shift() ?? { canceled: true, assets: null };
  if (picked === "fails") throw new Error(`The ${source} picker failed.`);
  return picked;
}

vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: async () => ({ granted: device.cameraAllowed }),
  launchCameraAsync: async (options: unknown) => next("camera", options),
  launchImageLibraryAsync: async (options: unknown) => next("library", options),
}));

describe("expo photo picker", () => {
  beforeEach(() => {
    device.queue.clear();
    device.cameraAllowed = true;
    device.options.length = 0;
  });

  testPhotoPicker(() => ({
    photos: createExpoPhotos(),
    willPick(source: PhotoSource, picked: LocalPick) {
      if (picked === "denied") {
        device.cameraAllowed = false;
        return;
      }
      const result =
        picked === "fails"
          ? "fails"
          : picked === "canceled"
            ? { canceled: true, assets: null }
            : { canceled: false, assets: [{ uri: "file:///picked", base64: picked.base64 }] };
      device.queue.set(source, [...(device.queue.get(source) ?? []), result]);
    },
  }));
});
