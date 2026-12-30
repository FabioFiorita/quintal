import { passedOnSchema } from "@porcelain/contracts";
import { SignJWT } from "jose";
import { expect, test } from "vitest";
import { testDaemon, testRepository } from "../../testing.ts";
import { createDoor, reachable, type Doorway } from "./routes.ts";

const host = "porcelain-made-up.example.com";
const key = "a key only the server knows";
const now = "2026-01-05T12:00:00.000Z";
const someId = "5b0c1e0a-7a55-4c0e-9d0e-0a4f3a1c2b3d";

const knock = ({ signedWith = key, aud = host, until = "2026-01-05T12:01:00.000Z" } = {}) =>
  new SignJWT({ aud })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(new Date(until))
    .sign(new TextEncoder().encode(signedWith));

function away(changes: Partial<Doorway> = {}) {
  const daemon = testDaemon();
  const door = createDoor();
  const doorway: Doorway = {
    host,
    key: async () => key,
    token: daemon.context.token,
    inside: (request) => daemon.app.fetch(request, daemon.context),
    now: () => now,
    secondsBetweenBeats: 20,
    ...changes,
  };
  const ask = async (method: string, path: string, bearer: string, body?: unknown) =>
    door.request(
      `http://${host}/api${path}`,
      {
        method,
        headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json" },
        body: body === undefined ? null : JSON.stringify(body),
      },
      doorway,
    );
  return { ...daemon, ask };
}

test("only the account server opens the door, and each knock lasts a minute", async () => {
  const { ask, context } = away();
  const strangers = [
    "",
    context.token,
    await knock({ signedWith: "another key" }),
    await knock({ aud: "porcelain-other.example.com" }),
    await knock({ until: "2026-01-05T11:59:59.000Z" }),
  ];
  for (const bearer of strangers) {
    expect((await ask("GET", "/machine", bearer)).status).toBe(401);
  }
  expect((await ask("GET", "/machine", await knock())).status).toBe(200);
  const unlinked = away({ key: async () => undefined });
  expect((await unlinked.ask("GET", "/machine", await knock())).status).toBe(401);
});

const onlyHere = [
  "GET /health",
  "GET /account",
  "POST /account",
  "DELETE /account",
  "GET /projects",
  "POST /projects",
  "GET /topics",
  "GET /topics/:topicId",
  "POST /topics",
  "PUT /topics/:topicId/explainer/:kind",
  "POST /topics/:topicId/claims",
  "DELETE /topics/:topicId/claims/:claimId",
  "POST /topics/:topicId/comments/:commentId/reply",
  "POST /topics/:topicId/questions",
  "DELETE /topics/:topicId/questions/:commentId",
  "POST /topics/:topicId/evidence",
  "DELETE /topics/:topicId/evidence/:evidenceId",
  "POST /topics/:topicId/check",
  "PUT /topics/:topicId/changes/groups",
];

test("every route of the daemon is either for the person or stays on the computer", async () => {
  const { app, ask } = away();
  const routes = app.routes
    .filter(({ method }) => method !== "ALL")
    .map(({ method, path }) => `${method} ${path.slice("/api".length)}`);
  expect(new Set(routes)).toEqual(new Set([...reachable, ...onlyHere]));
  for (const route of onlyHere) {
    const [method = "", path = ""] = route.split(" ");
    const refused = await ask(method, path.replace(/:\w+/g, someId), await knock());
    expect(refused.status, route).toBe(404);
  }
});

test("what the daemon says comes with its status, and a long answer keeps the line open", async () => {
  const daemon = away();
  const { id } = await daemon.review(testRepository().root);
  const read = async (method: string, path: string, body?: unknown) => {
    const answered = await daemon.ask(method, `/topics/${id}${path}`, await knock(), body);
    return passedOnSchema.parse(await answered.json());
  };
  expect(await read("PUT", "/labels", { labels: ["bread"] })).toMatchObject({
    status: 200,
    body: { labels: ["bread"] },
  });
  expect(await read("PUT", "/labels", {})).toMatchObject({ status: 400 });
  expect(await read("DELETE", "")).toEqual({ status: 204, body: null });

  const { promise, resolve } = Promise.withResolvers<Response>();
  const slow = away({ inside: () => promise, secondsBetweenBeats: 0.01 });
  const { body } = await slow.ask("GET", "/machine", await knock());
  const reader = body?.pipeThrough(new TextDecoderStream()).getReader();
  expect((await reader?.read())?.value).toBe(" ");
  resolve(Response.json({ name: "Studio" }));
  let rest = "";
  for (let part = await reader?.read(); part?.value; part = await reader?.read())
    rest += part.value;
  expect(JSON.parse(rest)).toEqual({ status: 200, body: { name: "Studio" } });
});
