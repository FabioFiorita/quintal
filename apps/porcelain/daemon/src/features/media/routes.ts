import { explainerKinds, changeSides } from "@porcelain/contracts";
import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { DaemonEnv } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { daemonRoutes } from "../../routes.ts";
import { mediaOf } from "../evidence/evidence.ts";
import { explainerAsset } from "../topics/explainer.ts";
import { serveFile } from "../../media/serve.ts";

const sideSchema = z.enum(changeSides);
const kindSchema = z.enum(explainerKinds);

function named<Value>(schema: z.ZodType<Value>, value: string) {
  const { data } = schema.safeParse(value);
  if (data === undefined) throw new DaemonError("not_found");
  return data;
}

type SidePath = "/topics/:topicId/evidence/:evidenceId/media/:side";

function sideOf({ env, req }: Context<DaemonEnv, SidePath>) {
  const { topicId, evidenceId, side } = req.param();
  return mediaOf(env, topicId, evidenceId, named(sideSchema, side));
}

const videoHeaders = { "content-security-policy": "default-src 'none'; sandbox" };

export const mediaRoutes = daemonRoutes();

mediaRoutes.get("/topics/:topicId/evidence/:evidenceId/media/:side", (context) =>
  serveFile(context.req.raw, sideOf(context).path, videoHeaders),
);

mediaRoutes.get("/topics/:topicId/evidence/:evidenceId/media/:side/poster", (context) => {
  const { posterPath } = sideOf(context);
  if (posterPath === undefined) throw new DaemonError("not_found");
  return serveFile(context.req.raw, posterPath, videoHeaders);
});

mediaRoutes.get("/topics/:topicId/explainer/:kind/:asset{.*}", (context) => {
  const { topicId, kind, asset } = context.req.param();
  return explainerAsset(context.env, context.req.raw, topicId, named(kindSchema, kind), asset);
});
