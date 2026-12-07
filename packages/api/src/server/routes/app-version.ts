import type { MiddlewareHandler } from "hono";
import {
  appUpdateRequiredCode,
  appVersionFileSchema,
  appVersionHeader,
  isOlderVersion,
  isOpenPath,
  parseAppVersion,
  type AppVersionFile,
} from "../../contracts/app-version.ts";

export function requireAppVersion(
  file: AppVersionFile,
  { open }: { open: readonly string[] },
): MiddlewareHandler {
  const minimum = parseAppVersion(appVersionFileSchema.parse(file).minimum);
  return async (context, next) => {
    const version = parseAppVersion(context.req.header(appVersionHeader));
    if (
      minimum === undefined ||
      version === undefined ||
      !isOlderVersion(version, minimum) ||
      isOpenPath(context.req.path, open)
    ) {
      return next();
    }
    return context.json({ error: appUpdateRequiredCode }, 426);
  };
}
