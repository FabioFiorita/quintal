import { passedOnSchema } from "@porcelain/contracts";
import { askedOfComputer } from "@porcelain/contracts/rules";
import { Hono, type Context } from "hono";
import { CloudError } from "../../../errors.ts";
import { requirePerson, type PersonEnv } from "../../../http/routes.ts";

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
  try {
    const init = { method, headers, body, signal, redirect: "manual" } as const;
    const answered = await env.askComputer(address, init);
    if (answered.status === 404) throw new CloudError("not_found");
    const { status, body: said } = passedOnSchema.parse(await answered.json());
    const isEmpty = status === 204;
    return new Response(isEmpty ? null : JSON.stringify(said), {
      status,
      headers: {
        "cache-control": "private, no-store",
        ...(isEmpty ? {} : { "content-type": "application/json" }),
      },
    });
  } catch (error) {
    throw error instanceof CloudError ? error : new CloudError("computer_off");
  }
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

passOnRoutes.delete("/projects/:projectId", requirePerson, async (context) => {
  const { reviews } = context.env;
  const { accountId } = context.var;
  const projectId = context.req.param("projectId");
  const computer = await reviews.computerWith(accountId, { projectId });
  if (computer) return askComputer(context, computer, inner(context));
  await reviews.removeProject(accountId, projectId);
  return context.body(null, 204);
});
