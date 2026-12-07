export type OldValue = string | number | null;

export type OldRow = Readonly<Record<string, OldValue>>;

export interface OldDatabaseFile {
  readonly name: string;
  readonly group?: string;
  readonly tables: Readonly<Record<string, readonly string[]>>;
}

export type OldFileContents = Readonly<Record<string, readonly OldRow[]>>;

export type OldFiles = Readonly<Record<string, OldFileContents | null>>;

export type OldSettings = Readonly<Record<string, unknown>> | null;

export interface OldAppData {
  read(files: readonly OldDatabaseFile[]): Promise<OldFiles>;
  settings(keys: readonly string[]): Promise<OldSettings>;
}

export function savedFlag(settings: NonNullable<OldSettings>, key: string) {
  const value = settings[key];
  return value === true || value === 1 || value === "1";
}
