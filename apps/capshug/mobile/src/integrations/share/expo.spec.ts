import { beforeEach, describe, expect, test, vi } from "vitest";
import { createExpoSharing } from "./expo.ts";
import { testFileSharing } from "./testing.ts";

const device = vi.hoisted(() => ({
  stored: new Map<string, Uint8Array>(),
  folders: new Set<string>(),
  shared: [] as { uri: string; type: string; bytes: Uint8Array }[],
}));

vi.mock("expo-sharing", () => ({
  shareAsync: async (uri: string, { mimeType }: { mimeType: string }) => {
    device.shared.push({ uri, type: mimeType, bytes: device.stored.get(uri) ?? new Uint8Array() });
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
    create() {
      device.stored.set(this.uri, new Uint8Array());
    }
    async write(bytes: Uint8Array) {
      device.stored.set(this.uri, bytes.slice());
    }
  }
  return { Directory, File, Paths: { cache: "file:///cache" } };
});

describe("expo file sharing", () => {
  beforeEach(() => {
    device.stored.clear();
    device.folders.clear();
    device.shared.length = 0;
  });

  testFileSharing(() => ({
    sharing: createExpoSharing(),
    shared: () =>
      device.shared.map(({ uri, type, bytes }) => ({
        name: decodeURIComponent(uri.split("/").pop() ?? ""),
        type,
        bytes,
      })),
  }));

  test("keeps the shared file in the cache's shared folder, even with a slash in its name", async () => {
    await createExpoSharing().share({
      name: "../capshug-report.pdf",
      type: "application/pdf",
      bytes: new Uint8Array([37, 80, 68, 70]),
    });
    expect(device.shared.map(({ uri }) => uri)).toEqual([
      "file:///cache/shared/.._capshug-report.pdf",
    ]);
  });

  test("removes the reports shared in an earlier session when the app starts", async () => {
    await createExpoSharing().share({
      name: "capshug-report.pdf",
      type: "application/pdf",
      bytes: new Uint8Array([37, 80, 68, 70]),
    });
    expect([...device.stored.keys()]).toEqual(["file:///cache/shared/capshug-report.pdf"]);
    createExpoSharing();
    expect([...device.stored.keys()]).toEqual([]);
  });
});
