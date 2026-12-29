import { createRoute } from "@hono/zod-openapi";
import { clipParams, playedClipSchema } from "@porcelain/contracts";
import { errors, openRoutes } from "../../access/routes/shared.ts";

const play = createRoute({
  method: "get",
  path: "/clips/{clip}",
  description: "Plays a video that a computer sent, while the visit that asks is open.",
  request: { params: clipParams, query: playedClipSchema },
  responses: {
    200: { description: "The whole video" },
    206: { description: "The part that was asked for" },
    ...errors(400, 404),
  },
});

export const playClipRoute = openRoutes().openapi(play, async (context) => {
  const { visits, clips, now } = context.env;
  const { visit, key } = context.req.valid("query");
  const computerId = await visits.computerOf(visit, now());
  const name = `${computerId}/${context.req.valid("param").clip}`;
  const { body, type, size, part } = await clips.play(name, context.req.raw.headers, key, now());
  const { offset, length } = part;
  const headers = {
    "accept-ranges": "bytes",
    "cache-control": "private, no-store",
    "content-length": String(length),
    "content-security-policy": "default-src 'none'; sandbox",
    "content-type": type,
    "x-content-type-options": "nosniff",
  };
  if (!context.req.header("range")) return context.body(body, 200, headers);
  const range = `bytes ${offset}-${offset + length - 1}/${size}`;
  return context.body(body, 206, { ...headers, "content-range": range });
});
