import { askedOfComputer } from "@porcelain/contracts/rules";
import { Hono, type Context } from "hono";
import { requirePerson, type PersonEnv } from "../../../http/routes.ts";
import { askComputer, type AskedComputer } from "../ask-computer.ts";

async function passOn({ env, req }: Context<PersonEnv>, computer: AskedComputer, path: string) {
  const { method, signal } = req.raw;
  const type = req.header("content-type");
  const { status, body } = await askComputer(env, computer, path + new URL(req.url).search, {
    method,
    headers: type === undefined ? {} : { "content-type": type },
    body: method === "GET" ? null : await req.arrayBuffer(),
    signal,
  });
  const isEmpty = status === 204;
  return new Response(isEmpty ? null : JSON.stringify(body), {
    status,
    headers: {
      "cache-control": "private, no-store",
      ...(isEmpty ? {} : { "content-type": "application/json" }),
    },
  });
}

export const passOnRoutes = new Hono<PersonEnv>();

for (const route of askedOfComputer) {
  const [method = "", path = ""] = route.split(" ");
  passOnRoutes.on(method, path, requirePerson, async (context) => {
    const { topicId, projectId } = context.req.param() as Record<string, string>;
    const { accountId } = context.var;
    const computer = await context.env.computers.holding(accountId, { topicId, projectId });
    return passOn(context, computer, context.req.path.slice("/api".length));
  });
}

passOnRoutes.get("/computers/:computerId/machine", requirePerson, async (context) => {
  const { accountId } = context.var;
  const computer = await context.env.computers.own(accountId, context.req.param("computerId"));
  return passOn(context, computer, "/machine");
});
