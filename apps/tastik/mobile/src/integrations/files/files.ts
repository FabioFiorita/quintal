export const fileSources = ["camera", "library", "files"] as const;
export type FileSource = (typeof fileSources)[number];

export interface PickedFile {
  readonly name: string;
  readonly file: Blob;
}

export type Picked = { readonly files: readonly PickedFile[] } | { readonly denied: true };

export interface DeviceFiles {
  pick(source: FileSource): Promise<Picked>;
  keep(file: Blob, name: string): Promise<string>;
  share(uri: string, type: string): Promise<void>;
}
