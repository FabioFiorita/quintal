import { createRoute } from "@hono/zod-openapi";
import { clipParams, playedClipSchema } from "@porcelain/contracts";
import { sendFile } from "../../../bucket.ts";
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
  const asked = context.req.raw.headers;
  return sendFile(asked, await clips.play(name, asked, key, now()), {
    "cache-control": "private, no-store",
    "content-security-policy": "default-src 'none'; sandbox",
  });
});
