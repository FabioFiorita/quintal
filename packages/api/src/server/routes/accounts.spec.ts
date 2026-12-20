import { createRoute, z } from "@hono/zod-openapi";
import { describe, expect, test } from "vitest";
import { requireAccount, type AccountEnv, type AccountRefusal } from "./accounts.ts";
import { guardedRoutes } from "./guards.ts";
import { jsonBody, validatedRoutes } from "./shared.ts";

class Refused extends Error {
  readonly code: AccountRefusal;

  constructor(code: AccountRefusal) {
    super(code);
    this.code = code;
  }
}

const answered = { 200: { description: "Who asked, and what for" } };
const read = createRoute({ method: "get", path: "/things", responses: answered });
const change = createRoute({
  method: "post",
  path: "/things",
  request: { body: jsonBody(z.object({ name: z.string() })) },
  responses: answered,
});

function app({ signedIn = "ana", changesLeft = true, closed = false } = {}) {
  const steps: string[] = [];
  const routes = guardedRoutes(validatedRoutes<AccountEnv, "invalid_input">(), [
    requireAccount((code) => new Refused(code)),
    async (context, next) => {
      steps.push(`second guard for ${context.var.accountId}`);
      if (closed) return context.json({ error: "closed" }, 403);
      await next();
    },
  ])
    .openapi(read, (context) => {
      steps.push("read");
      return context.json({ accountId: context.var.accountId });
    })
    .openapi(change, (context) => {
      steps.push("change");
      const { name } = context.req.valid("json");
      return context.json({ accountId: context.var.accountId, name });
    });
  routes.onError((error, context) => {
    if (error instanceof Refused) return context.json({ error: error.code }, 418);
    throw error;
  });
  const env = {
    accountId: async () => (signedIn ? signedIn : null),
    allowChange: async (accountId: string) => {
      steps.push(`counted ${accountId}`);
      return changesLeft;
    },
  };
  return {
    steps,
    routes,
    read: () => routes.request("/things", {}, env),
    change: (body: unknown) =>
      routes.request(
        "/things",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
        env,
      ),
  };
}

describe("routes that need an account", () => {
  test("give the handler the signed-in account and count only changes against the limit", async () => {
    const { steps, read, change } = app();
    expect(await (await read()).json()).toEqual({ accountId: "ana" });
    expect(await (await change({ name: "Milk" })).json()).toEqual({
      accountId: "ana",
      name: "Milk",
    });
    expect(steps).toEqual([
      "second guard for ana",
      "read",
      "counted ana",
      "second guard for ana",
      "change",
    ]);
  });

  test("refuse every route without an account, before counting anything", async () => {
    const { steps, read, change } = app({ signedIn: "" });
    for (const answer of [await read(), await change({ name: "Milk" })]) {
      expect(answer.status).toBe(418);
      expect(await answer.json()).toEqual({ error: "not_signed_in" });
    }
    expect(steps).toEqual([]);
  });

  test("refuse a change past the limit but still let the account read", async () => {
    const { steps, read, change } = app({ changesLeft: false });
    expect(await (await change({ name: "Milk" })).json()).toEqual({ error: "too_many_changes" });
    expect(steps).toEqual(["counted ana"]);
    expect((await read()).status).toBe(200);
  });

  test("answer invalid input first, without counting it as a change", async () => {
    for (const signedIn of ["ana", ""]) {
      const { steps, change } = app({ signedIn });
      const answer = await change({ name: 7 });
      expect(answer.status).toBe(400);
      expect(await answer.json()).toEqual({ error: "invalid_input" });
      expect(steps).toEqual([]);
    }
  });

  test("stop at a guard that answers for the route", async () => {
    const { steps, read } = app({ closed: true });
    const answer = await read();
    expect(answer.status).toBe(403);
    expect(await answer.json()).toEqual({ error: "closed" });
    expect(steps).toEqual(["second guard for ana"]);
  });

  test("describe the same API as routes without guards", () => {
    const info = { openapi: "3.1.0", info: { title: "Things", version: "1" } };
    const open = validatedRoutes<AccountEnv, "invalid_input">()
      .openapi(read, (context) => context.body(null))
      .openapi(change, (context) => context.body(null));
    expect(app().routes.getOpenAPI31Document(info)).toEqual(open.getOpenAPI31Document(info));
  });
});
