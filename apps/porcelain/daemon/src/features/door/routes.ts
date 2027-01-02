import { askedOfComputer } from "@porcelain/contracts/rules";
import { answerErrors } from "@quintal/api/server";
import { Hono, type Context } from "hono";
import { stream } from "hono/streaming";
import { jwtVerify } from "jose";
import { bearerOf } from "../../access/guard.ts";
import { DaemonError } from "../../errors.ts";
import { createScheduler } from "../../scheduler.ts";
import type { Answer } from "../../listen.ts";

export const reachable = [
  "GET /machine",
  "GET /projects",
  "GET /topics",
  "POST /topics/:topicId/files/lend",
  ...askedOfComputer,
];

export interface Doorway {
  host: string;
  key: () => Promise<string | undefined>;
  inside: Answer;
  token: string;
  now: () => string;
  secondsBetweenBeats: number;
}

interface DoorEnv {
  Bindings: Doorway;
}

async function isServer(context: Context<DoorEnv>) {
  const { key, host, now } = context.env;
  const known = await key();
  if (known === undefined) return false;
  const options = { algorithms: ["HS256"], audience: host, currentDate: new Date(now()) };
  return jwtVerify(bearerOf(context), new TextEncoder().encode(known), options).then(
    () => true,
    () => false,
  );
}

async function askInside({ env, req }: Context<DoorEnv>) {
  const { method } = req;
  const headers = new Headers({ authorization: `Bearer ${env.token}` });
  const type = req.header("content-type");
  if (type !== undefined) headers.set("content-type", type);
  const body = method === "GET" ? null : await req.arrayBuffer();
  return env.inside(new Request(req.url, { method, headers, body }));
}

export function createDoor() {
  const app = new Hono<DoorEnv>();
  app.onError(answerErrors((error, task) => console.error(`${task} failed`, error)));
  app.use(async (context, next) => {
    if (!(await isServer(context))) throw new DaemonError("not_connected");
    await next();
  });
  for (const route of reachable) {
    const [method = "", path = ""] = route.split(" ");
    app.on(method, `/api${path}`, (context) => {
      const answered = askInside(context);
      context.header("content-type", "application/json");
      return stream(context, async (written) => {
        const scheduler = createScheduler();
        scheduler.every(context.env.secondsBetweenBeats * 1000, async () => {
          await written.write(" ");
        });
        try {
          const { status, body } = await answered.then(async (one) => ({
            status: one.status,
            body: (await one.text()) || "null",
          }));
          await written.write(`{"status":${status},"body":${body}}`);
        } finally {
          void scheduler.stop();
        }
      });
    });
  }
  app.notFound(() => {
    throw new DaemonError("not_found");
  });
  return app;
}
