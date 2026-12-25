import { expect, test } from "vitest";
import type { PhotoPicker, PhotoSource } from "./photos.ts";
import type { LocalPick } from "./local.ts";

interface Recorder {
  photos: PhotoPicker;
  willPick(source: PhotoSource, next: LocalPick): void;
}

const jpeg = "/9j/4AAQSkZJRgABAQ==";
const png = "iVBORw0KGgoAAAANSUhEUg==";
const webp = "UklGRiQAAABXRUJQVlA4IA==";

export function testPhotoPicker(create: () => Recorder | Promise<Recorder>) {
  test("gives the photo taken or chosen as base64 with the type its bytes show", async () => {
    const recorder = await create();
    recorder.willPick("camera", { base64: jpeg });
    recorder.willPick("library", { base64: png });
    recorder.willPick("library", { base64: webp });
    expect(await recorder.photos.pick("camera")).toEqual({
      photo: { mimeType: "image/jpeg", data: jpeg },
    });
    expect(await recorder.photos.pick("library")).toEqual({
      photo: { mimeType: "image/png", data: png },
    });
    expect(await recorder.photos.pick("library")).toEqual({
      photo: { mimeType: "image/webp", data: webp },
    });
  });

  test("says when the person cancels and when the camera isn't allowed", async () => {
    const recorder = await create();
    recorder.willPick("library", "canceled");
    recorder.willPick("camera", "denied");
    expect(await recorder.photos.pick("library")).toEqual({ canceled: true });
    expect(await recorder.photos.pick("camera")).toEqual({ denied: true });
  });
}
