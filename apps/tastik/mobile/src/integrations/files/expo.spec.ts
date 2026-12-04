import { beforeEach, describe, vi } from "vitest";
import { createExpoFiles } from "./expo.ts";
import type { FileSource, PickedFile } from "./files.ts";
import { testFiles } from "./testing.ts";

const device = vi.hoisted(() => ({
  stored: new Map<string, Blob>(),
  queue: new Map<string, unknown[]>(),
  cameraAllowed: true,
  shared: [] as { uri: string; type: string }[],
}));

function next(source: string) {
  return device.queue.get(source)?.shift() ?? { canceled: true, assets: [] };
}

vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: async () => ({ granted: device.cameraAllowed }),
  launchCameraAsync: async () => next("camera"),
  launchImageLibraryAsync: async () => next("library"),
}));

vi.mock("expo-document-picker", () => ({
  getDocumentAsync: async () => next("files"),
}));

vi.mock("expo-sharing", () => ({
  shareAsync: async (uri: string, { mimeType }: { mimeType: string }) => {
    device.shared.push({ uri, type: mimeType });
  },
}));

vi.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache" },
  File: class {
    uri: string;
    constructor(directory: string, name: string) {
      this.uri = `${directory}/${name}`;
    }
    create() {}
    async write(content: string) {
      device.stored.set(this.uri, new Blob([Buffer.from(content, "base64")]));
    }
  },
}));

class NodeFileReader {
  result: string | null = null;
  error: Error | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(file: Blob) {
    void file.arrayBuffer().then((bytes) => {
      this.result = `data:${file.type};base64,${Buffer.from(bytes).toString("base64")}`;
      this.onload?.();
    });
  }
}

class NodeRequest {
  responseType = "";
  response: Blob | undefined;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private uri = "";
  open(_method: string, uri: string) {
    this.uri = uri;
  }
  send() {
    this.response = device.stored.get(this.uri);
    queueMicrotask(() => (this.response ? this.onload : this.onerror)?.());
  }
}

describe("expo files", () => {
  beforeEach(() => {
    device.stored.clear();
    device.queue.clear();
    device.cameraAllowed = true;
    device.shared.length = 0;
    vi.stubGlobal("FileReader", NodeFileReader);
    vi.stubGlobal("XMLHttpRequest", NodeRequest);
  });

  testFiles(() => ({
    files: createExpoFiles(),
    willPick(source: FileSource, picked: readonly PickedFile[] | "denied") {
      if (picked === "denied") {
        device.cameraAllowed = false;
        return;
      }
      const assets = picked.map(({ name, file }, index) => {
        const uri = `file:///picked/${source}-${index}`;
        device.stored.set(uri, file);
        return source === "files" ? { uri, name } : { uri, fileName: name };
      });
      device.queue.set(source, [...(device.queue.get(source) ?? []), { canceled: false, assets }]);
    },
    shared: () => [...device.shared],
  }));
});
