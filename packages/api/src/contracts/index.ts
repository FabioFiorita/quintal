import { z } from "zod";

export const deviceIdSchema = z
  .uuid()
  .describe("Made by the device, so the thing exists before the server has seen it.");

export const versionSchema = z.int().min(1);

export const spacedTextSchema = z.string().overwrite((value) => value.trim().replace(/\s+/g, " "));

export {
  appUpdateRequiredCode,
  appUpdateRequiredSchema,
  appVersionFileSchema,
  appVersionHeader,
  isOlderVersion,
  isOpenPath,
  parseAppVersion,
  type AppVersionFile,
} from "./app-version.ts";
