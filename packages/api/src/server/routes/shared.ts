import { OpenAPIHono, z, type Hook } from "@hono/zod-openapi";
import type { Env } from "hono";

const invalidInputCode = "invalid_input";

type WithInvalidInput<Code extends string> = typeof invalidInputCode extends Code ? [] : [never];

export function validatedRoutes<RouteEnv extends Env, Code extends string>(
  issueCodes: readonly NoInfer<Code>[] = [],
  ..._codesMustIncludeInvalidInput: WithInvalidInput<Code>
) {
  const isIssueCode = (message: string): message is Code =>
    (issueCodes as readonly string[]).includes(message);
  const invalidInput: Hook<unknown, RouteEnv, string, unknown> = (result, context) => {
    if (result.success) return;
    const code = result.error.issues.map(({ message }) => message).find(isIssueCode);
    return context.json({ error: code ?? invalidInputCode }, 400);
  };
  return new OpenAPIHono<RouteEnv>({ defaultHook: invalidInput });
}

export function describeErrors<Schema extends z.ZodType, Status extends number>(
  schema: Schema,
  descriptions: Record<Status, string>,
) {
  const responses = {} as Record<
    Status,
    { description: string; content: { "application/json": { schema: Schema } } }
  >;
  for (const status of Object.keys(descriptions).map(Number) as Status[]) {
    responses[status] = {
      description: descriptions[status],
      content: { "application/json": { schema } },
    };
  }
  return responses;
}

export function errorAnswers<Schema extends z.ZodType, Status extends number>(
  schema: Schema,
  descriptions: Record<Status, string>,
) {
  const responses = describeErrors(schema, descriptions);
  return <Answered extends Status>(...statuses: Answered[]) =>
    Object.fromEntries(statuses.map((status) => [status, responses[status]])) as Pick<
      typeof responses,
      Answered
    >;
}

export const jsonBody = <Schema extends z.ZodType>(schema: Schema) => ({
  required: true,
  content: { "application/json": { schema } },
});
