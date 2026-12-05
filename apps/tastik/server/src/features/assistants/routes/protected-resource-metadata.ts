import { Hono } from "hono";
import { mcpPath, mcpResource, protectedResourceMetadataPath } from "../domain.ts";
import type { AssistantsEnv } from "./shared.ts";

export const protectedResourceMetadataRoute = new Hono<AssistantsEnv>().get(
  `${protectedResourceMetadataPath}/:resource{.*}?`,
  (context) => {
    const resource = context.req.param("resource");
    if (resource !== undefined && `/${resource}` !== mcpPath) return context.notFound();
    const { origin } = context.env;
    return context.json({
      resource: mcpResource(origin),
      authorization_servers: [origin],
      scopes_supported: ["read", "write"],
      bearer_methods_supported: ["header"],
      resource_name: "Tastik",
    });
  },
);
