import { OpenAPIHono } from "@hono/zod-openapi";

export const appleAppSiteAssociationPath = "/.well-known/apple-app-site-association";

export function appleAppSiteAssociation({
  appIds,
  appLinkPaths = [],
}: {
  appIds: readonly string[];
  appLinkPaths?: readonly string[];
}) {
  const webcredentials = { apps: [...appIds] };
  if (appLinkPaths.length === 0) return { webcredentials };
  const components = appLinkPaths.map((path) => ({ "/": path }));
  return { webcredentials, applinks: { details: [{ appIDs: [...appIds], components }] } };
}

export function appleAppSiteAssociationRoute(options: {
  appIds: readonly string[];
  appLinkPaths?: readonly string[];
}) {
  const association = appleAppSiteAssociation(options);
  return new OpenAPIHono().get(appleAppSiteAssociationPath, (context) => context.json(association));
}
