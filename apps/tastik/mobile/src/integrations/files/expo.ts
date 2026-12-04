import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from "expo-image-picker";
import { shareAsync } from "expo-sharing";
import type { DeviceFiles, FileSource, Picked } from "./files.ts";

interface Chosen {
  readonly uri: string;
  readonly name: string | null | undefined;
}

function nameOf({ uri, name }: Chosen) {
  return name?.trim() || decodeURIComponent(uri.split("/").pop() ?? "") || "file";
}

function bytesOf(uri: string) {
  return new Promise<Blob>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.responseType = "blob";
    request.onload = () => resolve(request.response as Blob);
    request.onerror = () => reject(new Error("The picked file couldn't be read."));
    request.open("GET", uri);
    request.send();
  });
}

async function picked(chosen: readonly Chosen[]): Promise<Picked> {
  const files = await Promise.all(
    chosen.map(async (entry) => ({ name: nameOf(entry), file: await bytesOf(entry.uri) })),
  );
  return { files };
}

function base64Of(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const { result } = reader;
      if (typeof result === "string") resolve(result.replace(/^data:[^,]*,/, ""));
      else reject(new Error("The file couldn't be read."));
    };
    reader.onerror = () => reject(reader.error ?? new Error("The file couldn't be read."));
    reader.readAsDataURL(file);
  });
}

async function choose(source: FileSource): Promise<Picked> {
  if (source === "files") {
    const result = await getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    return result.canceled ? { files: [] } : picked(result.assets);
  }
  if (source === "camera") {
    const permission = await requestCameraPermissionsAsync();
    if (!permission.granted) return { denied: true };
    const result = await launchCameraAsync({ mediaTypes: ["images"] });
    return result.canceled
      ? { files: [] }
      : picked(result.assets.map((asset) => ({ uri: asset.uri, name: asset.fileName })));
  }
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
  });
  return result.canceled
    ? { files: [] }
    : picked(result.assets.map((asset) => ({ uri: asset.uri, name: asset.fileName })));
}

export function createExpoFiles(): DeviceFiles {
  return {
    pick: choose,
    async keep(file, name) {
      const kept = new File(Paths.cache, `${Date.now()}-${name.replace(/[/\\]/g, "_")}`);
      kept.create({ overwrite: true });
      await kept.write(await base64Of(file), { encoding: "base64" });
      return kept.uri;
    },
    share: (uri, type) => shareAsync(uri, { mimeType: type }),
  };
}
