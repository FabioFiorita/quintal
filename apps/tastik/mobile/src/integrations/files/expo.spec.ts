import { testFileTransport, type FileServer } from "@tastik/client/testing";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createExpoFileTransport, createExpoFiles } from "./expo.ts";
import type { FileSource, PickedFile } from "./files.ts";
import { testFiles } from "./testing.ts";

const device = vi.hoisted(() => ({
  stored: new Map<string, Blob>(),
  folders: new Set<string>(),
  queue: new Map<string, unknown[]>(),
  cameraAllowed: true,
  shared: [] as { uri: string; type: string }[],
  reads: 0,
  uploads: [] as { sessionType?: string }[],
  photosAs: [] as unknown[],
  server: (async () => new Response(null, { status: 500 })) as (
    request: Request,
  ) => Promise<Response>,
}));

function next(source: string) {
  const picked = device.queue.get(source)?.shift() ?? { canceled: true, assets: [] };
  if (picked === "fails") throw new Error(`The ${source} picker failed.`);
  return picked;
}

vi.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: async () => ({ granted: device.cameraAllowed }),
  launchCameraAsync: async () => next("camera"),
  launchImageLibraryAsync: async (options: { preferredAssetRepresentationMode?: string }) => {
    device.photosAs.push(options.preferredAssetRepresentationMode);
    return next("library");
  },
  UIImagePickerPreferredAssetRepresentationMode: { Compatible: "compatible" },
}));

vi.mock("expo-document-picker", () => ({
  getDocumentAsync: async () => next("files"),
}));

vi.mock("expo-sharing", () => ({
  shareAsync: async (uri: string, { mimeType }: { mimeType: string }) => {
    device.shared.push({ uri, type: mimeType });
  },
}));

vi.mock("expo-file-system", () => {
  function joined(parent: string | { uri: string }, name?: string) {
    const base = typeof parent === "string" ? parent : parent.uri;
    return name === undefined ? base : `${base}/${name}`;
  }
  class Directory {
    uri: string;
    constructor(parent: string | { uri: string }, name?: string) {
      this.uri = joined(parent, name);
    }
    get exists() {
      return [...device.folders, ...device.stored.keys()].some(
        (uri) => uri === this.uri || uri.startsWith(`${this.uri}/`),
      );
    }
    create() {
      device.folders.add(this.uri);
    }
    delete() {
      for (const uri of [...device.stored.keys(), ...device.folders]) {
        if (uri === this.uri || uri.startsWith(`${this.uri}/`)) {
          device.stored.delete(uri);
          device.folders.delete(uri);
        }
      }
    }
  }
  class File {
    uri: string;
    constructor(parent: string | { uri: string }, name?: string) {
      this.uri = joined(parent, name);
    }
    get size() {
      return device.stored.get(this.uri)?.size ?? 0;
    }
    get type() {
      return device.stored.get(this.uri)?.type ?? "";
    }
    create() {}
    async write(content: string) {
      device.stored.set(this.uri, new Blob([Buffer.from(content, "base64")]));
    }
    async copy(destination: { uri: string }) {
      const bytes = device.stored.get(this.uri);
      if (bytes) device.stored.set(destination.uri, bytes);
    }
    arrayBuffer() {
      return (device.stored.get(this.uri) ?? new Blob([])).arrayBuffer();
    }
    async upload(
      url: string,
      options: { httpMethod: string; headers: Record<string, string>; sessionType?: string },
    ) {
      const { httpMethod, headers } = options;
      device.uploads.push(options);
      const answer = await device.server(
        new Request(url, { method: httpMethod, headers, body: device.stored.get(this.uri) }),
      );
      return {
        status: answer.status,
        body: await answer.text(),
        headers: Object.fromEntries(answer.headers),
      };
    }
    static async downloadFileAsync(
      url: string,
      destination: File,
      { headers }: { headers: Record<string, string> },
    ) {
      const answer = await device.server(new Request(url, { headers }));
      if (!answer.ok) throw new Error(`UnableToDownload: ${answer.status}`);
      device.stored.set(destination.uri, await answer.blob());
      return destination;
    }
  }
  return { Directory, File, Paths: { cache: "file:///cache" } };
});

class NodeFileReader {
  result: string | null = null;
  error: Error | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(file: Blob) {
    device.reads += 1;
    void file.arrayBuffer().then((bytes) => {
      this.result = `data:${file.type};base64,${Buffer.from(bytes).toString("base64")}`;
      this.onload?.();
    });
  }
}

describe("expo files", () => {
  beforeEach(() => {
    device.stored.clear();
    device.folders.clear();
    device.queue.clear();
    device.cameraAllowed = true;
    device.shared.length = 0;
    device.reads = 0;
    vi.stubGlobal("FileReader", NodeFileReader);
  });

  testFiles(() => ({
    files: createExpoFiles(),
    willPick(source: FileSource, picked: readonly PickedFile[] | "denied" | "fails") {
      if (picked === "denied") {
        device.cameraAllowed = false;
        return;
      }
      const result =
        picked === "fails"
          ? "fails"
          : {
              canceled: false,
              assets: picked.map(({ name, file }, index) => {
                const uri = `file:///picked/${source}-${index}`;
                device.stored.set(uri, file);
                return source === "files" ? { uri, name } : { uri, fileName: name };
              }),
            };
      device.queue.set(source, [...(device.queue.get(source) ?? []), result]);
    },
    shared: () => [...device.shared],
  }));

  test("gives a picked file's size without reading its bytes, so a large video fits in memory", async () => {
    device.stored.set("file:///picked/video", new Blob([new Uint8Array(30_000_000)]));
    device.queue.set("files", [
      { canceled: false, assets: [{ uri: "file:///picked/video", name: "trip.mov" }] },
    ]);
    const picked = await createExpoFiles().pick("files");
    expect("files" in picked && picked.files.map(({ file }) => file.size)).toEqual([30_000_000]);
    expect(device.reads).toBe(0);
  });

  test("asks the iPhone for a JPEG of a HEIC photo, which Chrome and the Mac app can't show", async () => {
    device.photosAs.length = 0;
    await createExpoFiles().pick("library");
    expect(device.photosAs).toEqual(["compatible"]);
  });

  test("names a new camera photo by when it was taken", async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 4, 16, 10, 32), toFake: ["Date"] });
    const uri = "file:///cache/ImagePicker/cfdf7cdd-d56a-4226-8881-202ef9ee1efa.jpeg";
    device.stored.set(uri, new Blob([new Uint8Array(10)]));
    device.queue.set("camera", [{ canceled: false, assets: [{ uri, fileName: null }] }]);
    const picked = await createExpoFiles().pick("camera");
    vi.useRealTimers();
    expect("files" in picked && picked.files.map(({ name }) => name)).toEqual([
      "2026-12-04 16.10.32.jpeg",
    ]);
  });

  test("removes the files opened in an earlier session when the app starts", async () => {
    const files = createExpoFiles();
    const opened = await files.keep(new Blob(["total"]), "notes.txt");
    expect(device.stored.has(opened)).toBe(true);
    createExpoFiles();
    expect(device.stored.has(opened)).toBe(false);
  });
});

describe("expo file transport", () => {
  beforeEach(() => {
    device.stored.clear();
    device.folders.clear();
    device.uploads.length = 0;
    vi.stubGlobal("FileReader", NodeFileReader);
  });

  testFileTransport((server: FileServer) => {
    device.server = server;
    return createExpoFileTransport();
  });

  test("uploads in a foreground session, since expo-file-system 58.0.15 crashes on iOS when the first upload builds the background one", async () => {
    device.server = async () => Response.json({ id: "c" }, { status: 201 });
    await createExpoFileTransport().upload("http://tastik.test/upload", {
      method: "PUT",
      body: new Blob(["photo"], { type: "image/jpeg" }),
    });
    expect(device.uploads).toMatchObject([{ sessionType: "foreground" }]);
  });
});
