import { Hono, type Context } from "hono";
import { sendFile } from "../../../bucket.ts";
import { CloudError } from "../../../errors.ts";
import type { CloudEnv } from "../../../http/routes.ts";
import { askComputer } from "../ask-computer.ts";

const inFrame = { "access-control-allow-origin": "*", "cache-control": "private, max-age=3600" };
const evidenceHeaders = {
  ...inFrame,
  "content-security-policy": "default-src 'none'; sandbox",
};
const pageHeaders = {
  ...inFrame,
  "content-security-policy": [
    "default-src 'self' 'unsafe-inline' data: blob:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "sandbox allow-scripts",
  ].join("; "),
  "referrer-policy": "no-referrer",
};

async function show(
  { env, req }: Context<CloudEnv>,
  name: string,
  headers: Readonly<Record<string, string>>,
) {
  const { ticket = "", topicId = "" } = req.param() as Record<string, string>;
  const read = await env.keys.readTicket(ticket, env.now());
  if (read?.topicId !== topicId) throw new CloudError("not_found");
  const computer = await env.computers.shownTo(read.sessionId, topicId, env.now());
  const asked = req.raw.headers;
  const copy = () => env.files.read({ computerId: computer.id, topicId }, name, asked);
  const held = await copy();
  if (held) return sendFile(asked, held, headers);
  const { status } = await askComputer(env, computer, `/topics/${topicId}/files/lend`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name }),
  });
  const lent = status === 204 ? await copy() : undefined;
  if (!lent) throw new CloudError("not_found");
  return sendFile(asked, lent, headers);
}

const topic = "/shown/:ticket/topics/:topicId";

export const showMediaRoutes = new Hono<CloudEnv>()
  .get(`${topic}/evidence/:name`, (context) =>
    show(context, context.req.param("name"), evidenceHeaders),
  )
  .get(`${topic}/pages/:folder/:file{.+}`, (context) => {
    const { folder, file } = context.req.param();
    return show(context, `${folder}/${file}`, pageHeaders);
  });
