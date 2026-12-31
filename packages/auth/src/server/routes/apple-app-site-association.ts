import { OpenAPIHono } from "@hono/zod-openapi";
import { isDevServer } from "../../contracts/app-schemes.ts";

export const appleAppSiteAssociationPath = "/.well-known/apple-app-site-association";

interface PhoneApps {
  readonly appIds: { readonly production: string; readonly development: string };
  readonly appLinkPaths?: readonly string[];
}

function appleAppSiteAssociation({ appIds, appLinkPaths = [] }: PhoneApps, server: string) {
  const appId = isDevServer(server) ? appIds.development : appIds.production;
  const webcredentials = { apps: [appId] };
  if (appLinkPaths.length === 0) return { webcredentials };
  const components = appLinkPaths.map((path) => ({ "/": path }));
  return { webcredentials, applinks: { details: [{ appIDs: [appId], components }] } };
}

export function appleAppSiteAssociationRoute(phoneApps: PhoneApps) {
  return new OpenAPIHono().get(appleAppSiteAssociationPath, (context) =>
    context.json(appleAppSiteAssociation(phoneApps, context.req.url)),
  );
}
