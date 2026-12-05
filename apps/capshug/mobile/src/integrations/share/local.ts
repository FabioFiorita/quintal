import type { FileSharing, SharedFile } from "./share.ts";

export function createLocalSharing() {
  const shared: SharedFile[] = [];
  const sharing: FileSharing = {
    async share({ name, type, bytes }) {
      shared.push({ name, type, bytes: bytes.slice() });
    },
  };
  return { sharing, shared: (): readonly SharedFile[] => [...shared] };
}
