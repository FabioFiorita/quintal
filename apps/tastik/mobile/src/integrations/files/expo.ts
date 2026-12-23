import type { FileTransport } from "@tastik/client";
import { getDocumentAsync } from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
  UIImagePickerPreferredAssetRepresentationMode,
} from "expo-image-picker";
import { shareAsync } from "expo-sharing";
import type { DeviceFiles, FileSource, Picked } from "./files.ts";

interface Chosen {
  readonly uri: string;
  readonly name: string | null | undefined;
}

const openedFiles = new Directory(Paths.cache, "attachments");
let made = 0;

function freshFolder() {
  const folder = new Directory(openedFiles, `${Date.now()}-${++made}`);
  folder.create({ intermediates: true, idempotent: true });
  return folder;
}

function nameOf({ uri, name }: Chosen) {
  return name?.trim() || decodeURIComponent(uri.split("/").pop() ?? "") || "file";
}

function takenNow(uri: string) {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const time = `${two(now.getHours())}.${two(now.getMinutes())}.${two(now.getSeconds())}`;
  const extension = /\.[a-z0-9]+$/i.exec(uri)?.[0] ?? ".jpg";
  return `${day} ${time}${extension}`;
}

function picked(chosen: readonly Chosen[]): Picked {
  return { files: chosen.map((entry) => ({ name: nameOf(entry), file: new File(entry.uri) })) };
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

async function onDisk(file: Blob, name: string) {
  const kept = new File(freshFolder(), name.replace(/[/\\]/g, "_"));
  if (file instanceof File) {
    await file.copy(kept);
    return kept;
  }
  kept.create({ overwrite: true });
  await kept.write(await base64Of(file), { encoding: "base64" });
  return kept;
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
      : picked(result.assets.map((asset) => ({ uri: asset.uri, name: takenNow(asset.uri) })));
  }
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  return result.canceled
    ? { files: [] }
    : picked(result.assets.map((asset) => ({ uri: asset.uri, name: asset.fileName })));
}

export function createExpoFiles(): DeviceFiles {
  if (openedFiles.exists) openedFiles.delete();
  return {
    pick: choose,
    keep: async (file, name) => (await onDisk(file, name)).uri,
    share: (uri, type) => shareAsync(uri, { mimeType: type }),
  };
}

function plainHeaders(headers: HeadersInit | undefined) {
  const plain: Record<string, string> = {};
  new Headers(headers).forEach((value, name) => {
    plain[name] = value;
  });
  return plain;
}

export function createExpoFileTransport(): FileTransport {
  return {
    async upload(url, { body, method, headers }) {
      const file = body instanceof File ? body : await onDisk(body, "upload");
      const answer = await file.upload(url, {
        httpMethod: method === "POST" || method === "PATCH" ? method : "PUT",
        headers: plainHeaders(headers),
        sessionType: "foreground",
      });
      return new Response(answer.body, { status: answer.status, headers: answer.headers });
    },
    download: (url, { headers, signal }) =>
      File.downloadFileAsync(url, new File(freshFolder(), "download"), {
        headers: plainHeaders(headers),
        signal: signal ?? undefined,
      }),
  };
}
