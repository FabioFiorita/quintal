import { createRoute } from "@hono/zod-openapi";
import { computerNewsSchema } from "@porcelain/contracts";
import { jsonBody, requestTask } from "@quintal/api/server";
import { tellPhones } from "../../../actions/tell-phones.ts";
import { computerRoutes, errors } from "../../../http/routes.ts";

const tell = createRoute({
  method: "put",
  path: "/computer",
  description:
    "Says which machine this is and the version of each review on it. The reviews stay there.",
  request: { body: jsonBody(computerNewsSchema) },
  responses: { 204: { description: "Known" }, ...errors(400, 401) },
});

export const tellNewsRoute = computerRoutes().openapi(tell, async (context) => {
  const { env, req, body } = context;
  const { computer } = await env.computers.withSecret(context.var.secretHash);
  const { machineId, waiting, ...news } = req.valid("json");
  await env.computers.keepNews(computer, machineId, news);
  const place = { where: "request", task: requestTask(context) } as const;
  for (const { title, ...data } of waiting) {
    env.waitUntil(tellPhones(env, computer.accountId, title, data, place));
  }
  return body(null, 204);
});
