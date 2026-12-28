import { desktopOrigin } from "@porcelain/contracts";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { defineMiddleware } from "hono/handler";
import type { DaemonEnv } from "../context.ts";
import { DaemonError } from "../errors.ts";
import { isPass, isToken, mediaPurpose, sessionPurpose } from "./secrets.ts";

export const sessionCookie = "porcelain_session";

const localOrigin = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

export const allowOwnApps = cors({
  origin: (origin) => (origin === desktopOrigin || localOrigin.test(origin) ? origin : null),
  allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  allowHeaders: ["authorization", "content-type", "range"],
  exposeHeaders: ["accept-ranges", "content-length", "content-range"],
  maxAge: 600,
});

function hasToken({ req, env }: Context<DaemonEnv>) {
  const given = /^Bearer (\S+)$/i.exec(req.header("authorization") ?? "")?.[1];
  return given !== undefined && isToken(env.token, given);
}

function isFromThisPage({ req }: Context<DaemonEnv>) {
  if (req.method === "GET" || req.method === "HEAD") return true;
  return URL.parse(req.header("origin") ?? "")?.host === req.header("host");
}

export const requireToken = defineMiddleware<DaemonEnv>(async (context, next) => {
  if (!hasToken(context)) throw new DaemonError("not_connected");
  await next();
});

export const requireConnection = defineMiddleware<DaemonEnv>(async (context, next) => {
  const { token, now } = context.env;
  const session = getCookie(context, sessionCookie) ?? "";
  const connected =
    hasToken(context) || (isPass(token, sessionPurpose, session, now()) && isFromThisPage(context));
  if (!connected) throw new DaemonError("not_connected");
  await next();
});

export const requireTicket = defineMiddleware<DaemonEnv>(async (context, next) => {
  const { ticket = "", topicId = "" } = context.req.param() as Record<string, string>;
  const { token, now } = context.env;
  if (!isPass(token, mediaPurpose(topicId), ticket, now())) throw new DaemonError("not_connected");
  await next();
  context.res.headers.set("access-control-allow-origin", "*");
});
