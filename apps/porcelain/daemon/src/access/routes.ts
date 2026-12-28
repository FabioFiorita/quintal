import { createRoute } from "@hono/zod-openapi";
import { deleteCookie, setCookie } from "hono/cookie";
import { daemonRoutes, errors } from "../routes.ts";
import { requireToken, sessionCookie } from "./guard.ts";
import { later, sessionPurpose, signPass } from "./secrets.ts";

const open = createRoute({
  method: "post",
  path: "/session",
  description: "Trades the token for a cookie that scripts can't read, for a page on this address.",
  responses: { 204: { description: "The cookie is set" }, ...errors(401) },
});

const close = createRoute({
  method: "delete",
  path: "/session",
  responses: { 204: { description: "The cookie is gone" }, ...errors(401) },
});

const sessionHours = 30 * 24;

const routes = daemonRoutes();
routes.post("/session", requireToken);

export const sessionRoutes = routes
  .openapi(open, (context) => {
    const { token, now } = context.env;
    const expiresAt = later(now(), sessionHours);
    setCookie(context, sessionCookie, signPass(token, sessionPurpose, expiresAt), {
      path: "/api",
      httpOnly: true,
      sameSite: "Lax",
      expires: new Date(expiresAt),
    });
    return context.body(null, 204);
  })
  .openapi(close, (context) => {
    deleteCookie(context, sessionCookie, { path: "/api" });
    return context.body(null, 204);
  });
