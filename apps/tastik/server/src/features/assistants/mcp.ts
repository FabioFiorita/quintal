import { AccountRefused } from "@quintal/api/contracts/rules";
import { z } from "zod";
import { SubscriptionsError } from "@quintal/subscriptions/server";
import { ListsError } from "../lists/domain.ts";
import { hasWriteScope, type Assistant } from "./domain.ts";
import { tools, type Tool, type ToolContext } from "./tools.ts";

const supportedProtocolVersions = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;

const serverInfo = { name: "tastik", title: "Tastik", version: "1.0.0" };

const instructions =
  "Tastik keeps the lists a person keeps: what to buy, what to pack, what a trip cost, what's left to do. Lists have no dates. Each list has a kind: simple, stepper (items with a count), calculator (items with an amount and how many at that amount), kanban (todo, doing, done) or multi (any of them). Find lists with list_lists or search before changing them.";

type RequestId = string | number | null;

export interface McpReply {
  status: 200 | 202 | 400 | 403;
  body?: unknown;
  insufficientScope?: true;
}

const changeInsideList = z.object({ listId: z.string() });

export interface McpCall {
  assistant: Assistant;
  protocolVersion: string | undefined;
  toolContext(): ToolContext;
  change<Result>(listId: string | undefined, make: () => Promise<Result>): Promise<Result>;
}

const requestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

const toolCallSchema = z.object({
  name: z.string(),
  arguments: z.record(z.string(), z.unknown()).optional(),
});

function failure(
  id: RequestId,
  code: number,
  message: string,
  data?: unknown,
  status: McpReply["status"] = 200,
) {
  return {
    status,
    body: { jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } },
  } satisfies McpReply;
}

function success(id: RequestId, result: Record<string, unknown>): McpReply {
  return { status: 200, body: { jsonrpc: "2.0", id, result } };
}

function toolResult(structured: Record<string, unknown>, isError = false) {
  return {
    content: [{ type: "text", text: JSON.stringify(structured) }],
    structuredContent: structured,
    ...(isError ? { isError: true } : {}),
  };
}

function usableTools(assistant: Assistant) {
  return tools.filter((entry) => entry.access === "read" || hasWriteScope(assistant.scope));
}

function described(entry: Tool) {
  return {
    name: entry.name,
    title: entry.title,
    description: entry.description,
    inputSchema: z.toJSONSchema(entry.input, { io: "input", unrepresentable: "any" }),
    annotations: {
      title: entry.title,
      readOnlyHint: entry.access === "read",
      destructiveHint: entry.access === "overwrite",
      openWorldHint: false,
    },
  };
}

function negotiated(requested: unknown) {
  return (
    supportedProtocolVersions.find((version) => version === requested) ??
    supportedProtocolVersions[0]
  );
}

async function callTool(call: McpCall, id: RequestId, params: unknown): Promise<McpReply> {
  const parsed = toolCallSchema.safeParse(params);
  if (!parsed.success) return failure(id, -32602, "Invalid tool call");
  const entry = tools.find((candidate) => candidate.name === parsed.data.name);
  if (!entry) return failure(id, -32602, `Unknown tool: ${parsed.data.name}`);
  if (entry.access !== "read" && !hasWriteScope(call.assistant.scope)) {
    return {
      ...failure(id, -32003, "insufficient_scope", { requiredScope: "read write" }, 403),
      insufficientScope: true,
    };
  }
  const input = entry.input.safeParse(parsed.data.arguments ?? {});
  if (!input.success) {
    return success(
      id,
      toolResult({ error: "invalid_input", issues: z.flattenError(input.error) }, true),
    );
  }
  try {
    const run = () => entry.run(call.toolContext(), input.data);
    const { listId } = changeInsideList.safeParse(input.data).data ?? {};
    return success(
      id,
      toolResult(await (entry.access === "read" ? run() : call.change(listId, run))),
    );
  } catch (error) {
    if (
      error instanceof ListsError ||
      error instanceof SubscriptionsError ||
      error instanceof AccountRefused
    ) {
      return success(id, toolResult({ error: error.code }, true));
    }
    throw error;
  }
}

export async function answerMcp(call: McpCall, message: unknown): Promise<McpReply> {
  if (Array.isArray(message))
    return failure(null, -32600, "Batches aren't supported", undefined, 400);
  if (
    call.protocolVersion !== undefined &&
    !supportedProtocolVersions.some((version) => version === call.protocolVersion)
  ) {
    return failure(
      null,
      -32022,
      "Unsupported protocol version",
      { supported: supportedProtocolVersions, requested: call.protocolVersion },
      400,
    );
  }
  const parsed = requestSchema.safeParse(message);
  if (!parsed.success) {
    const answersServer =
      typeof message === "object" &&
      message !== null &&
      ("result" in message || "error" in message);
    return answersServer
      ? { status: 202 }
      : failure(null, -32600, "Invalid request", undefined, 400);
  }
  const { id, method, params } = parsed.data;
  if (id === undefined) return { status: 202 };
  switch (method) {
    case "initialize":
      return success(id, {
        protocolVersion: negotiated(params?.["protocolVersion"]),
        capabilities: { tools: { listChanged: false } },
        serverInfo,
        instructions,
      });
    case "ping":
      return success(id, {});
    case "tools/list":
      return success(id, { tools: usableTools(call.assistant).map(described) });
    case "tools/call":
      return callTool(call, id, params);
    default:
      return failure(id, -32601, `Method not found: ${method}`);
  }
}
