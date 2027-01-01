import { z } from "@hono/zod-openapi";
import { explainerPage, explainerSandbox } from "@porcelain/contracts";
import { changeSides, explainerKinds } from "@porcelain/contracts/rules";
import { Hono, type Context } from "hono";
import { sendFile } from "../../../bucket.ts";
import { CloudError } from "../../../errors.ts";
import type { CloudEnv } from "../../../http/routes.ts";
import { briefingLook } from "../briefing-look.ts";

const inFrame = { "access-control-allow-origin": "*", "cache-control": "private, max-age=3600" };
const evidenceHeaders = {
  ...inFrame,
  "content-security-policy": "default-src 'none'; sandbox",
};
const pageHeaders = { ...inFrame, ...explainerSandbox };

const sideSchema = z.enum(changeSides);
const kindSchema = z.enum(explainerKinds);

function named<Value>(schema: z.ZodType<Value>, value: string | undefined) {
  const { data } = schema.safeParse(value);
  if (data === undefined) throw new CloudError("not_found");
  return data;
}

async function shown({ env, req }: Context<CloudEnv>) {
  const { ticket = "", topicId = "" } = req.param() as Record<string, string>;
  const read = await env.keys.readTicket(ticket, env.now());
  if (!read || read.topicId !== topicId) throw new CloudError("not_found");
  return { accountId: await env.reviews.shownTo(read.sessionId, topicId, env.now()), topicId };
}

async function evidence(context: Context<CloudEnv>, poster: boolean) {
  const { env, req } = context;
  const { accountId, topicId } = await shown(context);
  const { evidenceId = "", side } = req.param() as Record<string, string>;
  const { reviews } = env;
  const name = await reviews.mediaName(topicId, evidenceId, named(sideSchema, side), poster);
  const asked = req.raw.headers;
  return sendFile(asked, await reviews.file(accountId, topicId, name, asked), evidenceHeaders);
}

const topic = "/shown/:ticket/topics/:topicId";

export const showMediaRoutes = new Hono<CloudEnv>()
  .get(`${topic}/evidence/:evidenceId/media/:side`, (context) => evidence(context, false))
  .get(`${topic}/evidence/:evidenceId/media/:side/poster`, (context) => evidence(context, true))
  .get(`${topic}/explainer/:kind/:asset{.*}`, async (context) => {
    const { env, req } = context;
    const { accountId, topicId } = await shown(context);
    const { kind, asset } = req.param();
    const page = await env.reviews.explainer(topicId, named(kindSchema, kind));
    const { entry, assetDir, html } = page;
    const look = page.plain ? briefingLook : undefined;
    if (asset === "") {
      return new Response(null, {
        status: 302,
        headers: { ...pageHeaders, location: `./${entry}` },
      });
    }
    if (html !== null && asset === entry) return explainerPage(html, look);
    if (assetDir === null) throw new CloudError("not_found");
    const read = (asked: Headers) =>
      env.reviews.file(accountId, topicId, `${assetDir}/${asset}`, asked);
    if (asset === entry) {
      return explainerPage(await new Response((await read(new Headers())).body).text(), look);
    }
    return sendFile(req.raw.headers, await read(req.raw.headers), pageHeaders);
  });
