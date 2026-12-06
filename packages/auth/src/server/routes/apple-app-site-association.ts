import { OpenAPIHono } from "@hono/zod-openapi";

export const appleAppSiteAssociationPath = "/.well-known/apple-app-site-association";

export function appleAppSiteAssociationRoute({ appIds }: { appIds: readonly string[] }) {
  const association = { webcredentials: { apps: [...appIds] } };
  return new OpenAPIHono().get(appleAppSiteAssociationPath, (context) => context.json(association));
}
