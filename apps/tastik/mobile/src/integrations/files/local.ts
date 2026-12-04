import type { DeviceFiles, FileSource, Picked, PickedFile } from "./files.ts";

export function createLocalFiles() {
  const waiting = new Map<FileSource, Picked[]>();
  const kept = new Map<string, Blob>();
  const shared: { uri: string; type: string; file: Blob | undefined }[] = [];
  const files: DeviceFiles = {
    async pick(source) {
      return waiting.get(source)?.shift() ?? { files: [] };
    },
    async keep(file, name) {
      const uri = `${URL.createObjectURL(file)}#${encodeURIComponent(name)}`;
      kept.set(uri, file);
      return uri;
    },
    async share(uri, type) {
      shared.push({ uri, type, file: kept.get(uri) });
    },
  };
  return {
    files,
    willPick(source: FileSource, picked: readonly PickedFile[] | "denied") {
      const next: Picked = picked === "denied" ? { denied: true } : { files: picked };
      waiting.set(source, [...(waiting.get(source) ?? []), next]);
    },
    shared: () => [...shared],
  };
}
