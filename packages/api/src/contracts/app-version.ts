import { z } from "zod";

export const appVersionHeader = "app-version";
export const appUpdateRequiredCode = "app_update_required" as const;

const versionPattern = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

type Version = readonly [number, number, number];

export function parseAppVersion(value: string | null | undefined): Version | undefined {
  const parts = versionPattern.exec(value ?? "");
  if (!parts) return undefined;
  return [Number(parts[1]), Number(parts[2]), Number(parts[3])];
}

export function isOlderVersion(version: Version, than: Version) {
  for (const [index, part] of version.entries()) {
    if (part !== than[index]) return part < (than[index] ?? 0);
  }
  return false;
}

const versionSchema = z.string().regex(versionPattern, "Write the version as major.minor.patch.");

export const appVersionFileSchema = z
  .object({
    version: versionSchema.describe("The version this build of the app reports."),
    minimum: versionSchema
      .optional()
      .describe(
        "Builds older than this see Update required. Absent, nobody is blocked. Raise it in its own pull request.",
      ),
  })
  .refine(
    ({ version, minimum }) =>
      minimum === undefined ||
      !isOlderVersion(parseAppVersion(version) ?? [0, 0, 0], parseAppVersion(minimum) ?? [0, 0, 0]),
    {
      message:
        "The minimum is newer than the version, so every build, the newest included, would be asked to update. Keep the minimum at or below the version.",
      path: ["minimum"],
    },
  );

export type AppVersionFile = z.infer<typeof appVersionFileSchema>;

export const appUpdateRequiredSchema = z.object({ error: z.literal(appUpdateRequiredCode) });

export function isOpenPath(path: string, open: readonly string[]) {
  return open.some((entry) =>
    entry.endsWith("/*") ? path.startsWith(entry.slice(0, -1)) : path === entry,
  );
}
