import { createHash, timingSafeEqual } from "node:crypto";
import type { Context } from "hono";
import { defineMiddleware } from "hono/handler";
import type { DaemonEnv } from "../context.ts";
import { DaemonError } from "../errors.ts";

const digest = (text: string) => createHash("sha256").update(text).digest();

export const bearerOf = ({ req }: Context) =>
  /^Bearer (\S+)$/i.exec(req.header("authorization") ?? "")?.[1] ?? "";

export const requireToken = defineMiddleware<DaemonEnv>(async (context, next) => {
  if (!timingSafeEqual(digest(bearerOf(context)), digest(context.env.token))) {
    throw new DaemonError("not_connected");
  }
  await next();
});

export const requireReviews = defineMiddleware<DaemonEnv>(async ({ env }, next) => {
  if (!env.account.current()) throw new DaemonError("not_linked");
  await next();
  await env.news.tell();
});
