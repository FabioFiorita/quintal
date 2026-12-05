export interface SharedFile {
  readonly name: string;
  readonly type: string;
  readonly bytes: Uint8Array;
}

export interface FileSharing {
  share(file: SharedFile): Promise<void>;
}
