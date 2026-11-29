import {
  createGreetingSchema,
  greetingSchema,
  greetingsSchema,
  invalidGreetingSchema,
  type InvalidGreeting,
} from "@hello/contracts";
import { createRoute, OpenAPIHono } from "@hono/zod-openapi";
import { HTTPException } from "hono/http-exception";
import { createGreeting, listGreetings, type GreetingStore } from "./domain.ts";

export interface GreetingDependencies {
  greetings: GreetingStore;
  newId: () => string;
  now: () => string;
}

const create = createRoute({
  method: "post",
  path: "/greetings",
  request: {
    body: { required: true, content: { "application/json": { schema: createGreetingSchema } } },
  },
  responses: {
    201: {
      description: "Greeting created",
      content: { "application/json": { schema: greetingSchema } },
    },
    400: {
      description: "Invalid greeting input",
      content: { "application/json": { schema: invalidGreetingSchema } },
    },
  },
});

const list = createRoute({
  method: "get",
  path: "/greetings",
  responses: {
    200: {
      description: "Newest greetings",
      content: { "application/json": { schema: greetingsSchema } },
    },
  },
});

const invalidGreeting: InvalidGreeting = { error: "invalid_greeting" };

export function greetingRoutes() {
  return new OpenAPIHono<{ Bindings: GreetingDependencies }>()
    .onError((error, context) => {
      if (error instanceof HTTPException && error.status === 400) {
        return context.json(invalidGreeting, 400);
      }
      throw error;
    })
    .openapi(
      create,
      async (context) => {
        const { greetings, newId, now } = context.env;
        const { name } = context.req.valid("json");
        const greeting = await createGreeting(greetings, name, newId(), now());
        return context.json(greeting, 201);
      },
      (result, context) => {
        if (!result.success) {
          return context.json(invalidGreeting, 400);
        }
      },
    )
    .openapi(list, async (context) =>
      context.json(await listGreetings(context.env.greetings), 200),
    );
}
