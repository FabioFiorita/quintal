import { z } from "zod";
import { spaced } from "./spaced.pure.ts";

export const deviceIdSchema = z
  .uuid()
  .describe("Made by the device, so the thing exists before the server has seen it.");

export const pushTokenSchema = z
  .string()
  .regex(/^Expo(?:nent)?PushToken\[[^\]]{1,200}\]$/)
  .describe("The Expo push token the phone got for this app.");

export const versionSchema = z.int().min(1);

export const spacedTextSchema = z.string().overwrite(spaced);

export { appVersionHeader, type AppVersionFile } from "./app-version.ts";
