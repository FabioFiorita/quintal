import { askedOfComputer } from "@porcelain/contracts/rules";
import { Hono, type Context } from "hono";
import { CloudError } from "../../../errors.ts";
import { requirePerson, type PersonEnv } from "../../access/routes/shared.ts";

const isAnswer = ({ status, headers }: Response) =>
  status === 204 || headers.get("content-type")?.startsWith("application/json");

async function askComputer(
  { env, req }: Context<PersonEnv>,
  computer: { id: string; host: string },
  path: string,
) {
  const { method, signal } = req.raw;
  const headers: Record<string, string> = {
    authorization: `Bearer ${await env.keys.knock(computer, env.now())}`,
  };
  const type = req.header("content-type");
  if (type !== undefined) headers["content-type"] = type;
  const body = method === "GET" ? null : await req.arrayBuffer();
  const address = `https://${computer.host}/api${path}${new URL(req.url).search}`;
  const answered = await env
    .askComputer(address, { method, headers, body, signal, redirect: "manual" })
    .catch(() => undefined);
  if (!answered || !isAnswer(answered)) throw new CloudError("computer_off");
  return new Response(answered.body, {
    status: answered.status,
    headers: { "cache-control": "private, no-store", "content-type": "application/json" },
  });
}

const inner = ({ req }: Context) => req.path.slice("/api".length);

export const passOnRoutes = new Hono<PersonEnv>();

for (const route of askedOfComputer) {
  const [method = "", path = ""] = route.split(" ");
  passOnRoutes.on(method, path, requirePerson, async (context) => {
    const { reviews } = context.env;
    const computer = await reviews.computerWith(context.var.accountId, context.req.param());
    if (!computer) throw new CloudError("computer_off");
    return askComputer(context, computer, inner(context));
  });
}

passOnRoutes.get("/computers/:computerId/machine", requirePerson, async (context) => {
  const { accountId } = context.var;
  const { id, host } = await context.env.computers.own(accountId, context.req.param("computerId"));
  return askComputer(context, { id, host }, "/machine");
});

passOnRoutes.delete("/topics/:topicId", requirePerson, async (context) => {
  const { reviews } = context.env;
  const { accountId } = context.var;
  const topicId = context.req.param("topicId");
  const computer = await reviews.computerWith(accountId, { topicId });
  if (computer) return askComputer(context, computer, inner(context));
  await reviews.remove(accountId, topicId);
  return context.body(null, 204);
});
