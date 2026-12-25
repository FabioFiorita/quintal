import { AccountRefused } from "@quintal/api/contracts/rules";
import { Hono } from "hono";
import { requireSubscription, subscriptionsContext } from "@quintal/subscriptions/server";

import {
  accountAttachmentsContext,
  accountListsContext,
  requireOwnerSubscription,
} from "../../lists/routes/shared.ts";
import { assistantWithToken, mcpPath, protectedResourceMetadataPath } from "../domain.ts";
import { answerMcp } from "../mcp.ts";
import { assistantsContext, type AssistantsEnv } from "./shared.ts";

function challenge(origin: string, error?: { code: string; description: string }) {
  const parts = [
    ...(error ? [`error="${error.code}"`, `error_description="${error.description}"`] : []),
    `scope="read write"`,
    `resource_metadata="${origin}${protectedResourceMetadataPath}${mcpPath}"`,
  ];
  return `Bearer ${parts.join(", ")}`;
}

const bearer = /^Bearer\s+(\S+)$/i;
const notJson = Symbol("not json");
const onlyPost = { allow: "POST" };

export const mcpRoute = new Hono<AssistantsEnv>()
  .post("/mcp", async (context) => {
    const { env } = context;
    const origin = context.req.header("origin");
    if (origin !== undefined && origin !== env.origin) {
      return context.json({ error: "forbidden" }, 403);
    }
    const token = bearer.exec(context.req.header("authorization") ?? "")?.[1];
    const assistant = token && (await assistantWithToken(assistantsContext(env), token));
    if (!assistant) {
      const error = token
        ? { code: "invalid_token", description: "The token expired or was revoked." }
        : undefined;
      return context.json({ error: error?.code ?? "not_signed_in" }, 401, {
        "www-authenticate": challenge(env.origin, error),
      });
    }
    const message: unknown = await context.req.json().catch(() => notJson);
    if (message === notJson) {
      return context.json(
        { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
        400,
      );
    }
    const reply = await answerMcp(
      {
        assistant,
        protocolVersion: context.req.header("mcp-protocol-version"),
        toolContext: () => ({
          assistant,
          lists: accountListsContext(env, assistant.accountId),
          attachments: accountAttachmentsContext(env, assistant.accountId),
          assistants: assistantsContext(env),
          rooms: env.rooms,
        }),
        beforeChange: async (listId) => {
          await requireSubscription(subscriptionsContext(env), assistant.accountId);
          if (listId !== undefined) {
            await requireOwnerSubscription(
              env,
              accountListsContext(env, assistant.accountId),
              listId,
            );
          }
          if (!(await env.allowChange(assistant.accountId))) {
            throw new AccountRefused("too_many_changes");
          }
        },
      },
      message,
    );
    if (reply.body === undefined) return context.body(null, 202);
    const headers: Record<string, string> = reply.insufficientScope
      ? {
          "www-authenticate": challenge(env.origin, {
            code: "insufficient_scope",
            description: "This assistant can only read. Connect it again with read and change.",
          }),
        }
      : {};
    return context.json(reply.body, reply.status, headers);
  })
  .get("/mcp", (context) => context.body(null, 405, onlyPost))
  .delete("/mcp", (context) => context.body(null, 405, onlyPost));
