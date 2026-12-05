import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import type { FileSharing } from "./share.ts";

const sharedFiles = new Directory(Paths.cache, "shared");

export function createExpoSharing(): FileSharing {
  if (sharedFiles.exists) sharedFiles.delete();
  return {
    async share({ name, type, bytes }) {
      sharedFiles.create({ intermediates: true, idempotent: true });
      const file = new File(sharedFiles, name.replace(/[/\\]/g, "_"));
      file.create({ overwrite: true });
      await file.write(bytes);
      await shareAsync(file.uri, { mimeType: type });
    },
  };
}
