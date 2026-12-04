import { expect, test } from "vitest";
import type { DeviceFiles, FileSource, PickedFile } from "./files.ts";

interface Recorder {
  files: DeviceFiles;
  willPick(source: FileSource, picked: readonly PickedFile[] | "denied" | "fails"): void;
  shared(): readonly { uri: string; type: string }[];
}

const photo = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });

export function testFiles(create: () => Recorder | Promise<Recorder>) {
  test("gives the files picked from each source with their names and bytes", async () => {
    const recorder = await create();
    recorder.willPick("library", [{ name: "beach.png", file: photo() }]);
    recorder.willPick("files", [{ name: "notes.txt", file: new Blob(["total"]) }]);
    const library = await recorder.files.pick("library");
    const documents = await recorder.files.pick("files");
    expect("files" in library && library.files.map(({ name }) => name)).toEqual(["beach.png"]);
    expect("files" in library && (await library.files[0]?.file.arrayBuffer())?.byteLength).toBe(4);
    expect("files" in documents && documents.files.map(({ name }) => name)).toEqual(["notes.txt"]);
  });

  test("gives no files when the person cancels, and says when the camera isn't allowed", async () => {
    const recorder = await create();
    recorder.willPick("camera", "denied");
    expect(await recorder.files.pick("library")).toEqual({ files: [] });
    expect(await recorder.files.pick("camera")).toEqual({ denied: true });
  });

  test("a picker that fails gives the failure instead of an empty pick", async () => {
    const recorder = await create();
    recorder.willPick("files", "fails");
    await expect(recorder.files.pick("files")).rejects.toThrow();
  });

  test("keeps a file and shares it with its type", async () => {
    const recorder = await create();
    const uri = await recorder.files.keep(photo(), "beach.png");
    await recorder.files.share(uri, "image/png");
    expect(recorder.shared()).toMatchObject([{ uri, type: "image/png" }]);
  });
}
