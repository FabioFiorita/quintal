import { doorName, mediaTicketSchema, oneUseCodeSchema } from "@porcelain/contracts";
import { answerErrors } from "@quintal/api/server";
import { Hono, type Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { defineMiddleware } from "hono/handler";
import { isPass, later, signPass } from "../../access/secrets.ts";
import type { DaemonContext } from "../../context.ts";
import { DaemonError } from "../../errors.ts";
import { mediaRoutes } from "../media/routes.ts";
import type { Answer } from "../../listen.ts";
import type { Link } from "../account/link-file.ts";
import { allowClips, createClips, isVideo } from "./clips.ts";
import { whileOpen } from "./still-open.ts";

export const reachable = [
  "GET /machine",
  "GET /projects",
  "GET /projects/:projectId/samples",
  "POST /projects/:projectId/samples",
  "GET /projects/:projectId/samples/file",
  "GET /topics",
  "GET /topics/:topicId",
  "GET /topics/:topicId/deliveries",
  "GET /topics/:topicId/changes",
  "GET /topics/:topicId/changes/file",
  "GET /topics/:topicId/tree",
  "GET /topics/:topicId/file",
  "GET /topics/:topicId/commits/:sha",
  "GET /topics/:topicId/pull",
  "POST /topics/:topicId/pull",
  "PUT /topics/:topicId/archive",
  "PUT /topics/:topicId/labels",
  "POST /topics/:topicId/send",
  "PUT /topics/:topicId/approval",
  "POST /topics/:topicId/claims/recheck",
  "PUT /topics/:topicId/claims/:claimId/decision",
  "DELETE /topics/:topicId/claims/:claimId/decision",
  "POST /topics/:topicId/comments",
  "PATCH /topics/:topicId/comments/:commentId",
  "PUT /topics/:topicId/changes/reviewed",
  "POST /topics/:topicId/changes/groups",
  "GET /topics/:topicId/samples",
  "POST /topics/:topicId/samples",
];

const visitCookie = "__Host-porcelain_visit";
const visitHours = 30 * 24;
const visitPurpose = (visitId: string) => `visit ${visitId}`;
const shownPurpose = (visitId: string, topicId: string) => `shown ${visitId} ${topicId}`;
const passedOn = ["accept", "content-type", "range"];

export interface DoorEnv {
  Bindings: {
    daemon: DaemonContext;
    link: Link;
    inside: Answer;
    page: Answer;
    beat: number;
  };
  Variables: { visitId: string };
}

type DoorContext = Context<DoorEnv>;

function split(pass: string) {
  const at = pass.indexOf(".");
  return { visitId: pass.slice(0, at), signed: pass.slice(at + 1) };
}

async function requireOpen({ env }: DoorContext, visitId: string) {
  if (!(await env.daemon.account.isVisitOpen(visitId))) throw new DaemonError("not_connected");
}

function isFromThisPage({ env, req }: DoorContext) {
  const site = req.header("sec-fetch-site");
  if (site !== undefined && site !== "same-origin") return false;
  const reads = req.method === "GET" || req.method === "HEAD";
  return reads || req.header("origin") === `https://${env.link.host}`;
}

const requireOwnPage = defineMiddleware<DoorEnv>(async (context, next) => {
  if (!isFromThisPage(context)) throw new DaemonError("not_connected");
  await next();
});

const requireVisit = defineMiddleware<DoorEnv>(async (context, next) => {
  const { token, now } = context.env.daemon;
  const { visitId, signed } = split(getCookie(context, visitCookie) ?? "");
  if (!isPass(token, visitPurpose(visitId), signed, now())) throw new DaemonError("not_connected");
  await requireOpen(context, visitId);
  context.set("visitId", visitId);
  await next();
});

const requireShown = defineMiddleware<DoorEnv>(async (context, next) => {
  const { pass = "", topicId = "" } = context.req.param() as Record<string, string>;
  const { token, now } = context.env.daemon;
  const { visitId, signed } = split(pass);
  if (!isPass(token, shownPurpose(visitId, topicId), signed, now())) {
    throw new DaemonError("not_connected");
  }
  await requireOpen(context, visitId);
  context.set("visitId", visitId);
  await next();
  context.res.headers.set("access-control-allow-origin", "*");
});

function askInside(
  { inside, daemon, link }: DoorEnv["Bindings"],
  path: string,
  init?: RequestInit,
) {
  const headers = new Headers(init?.headers);
  headers.set("authorization", `Bearer ${daemon.token}`);
  return inside(new Request(`http://${link.host}/api${path}`, { ...init, headers }));
}

async function passOn({ env, req }: DoorContext, path: string) {
  const { search } = new URL(req.url);
  const headers = new Headers();
  for (const name of passedOn) {
    const value = req.header(name);
    if (value !== undefined) headers.set(name, value);
  }
  const { method, signal } = req.raw;
  const body = method === "GET" || method === "HEAD" ? null : await req.arrayBuffer();
  const answered = await askInside(env, path + search, { method, headers, body, signal });
  return new Response(answered.body, answered);
}

const inner = ({ req }: DoorContext) => req.path.slice("/api".length);

const toItself = defineMiddleware<DoorEnv>(async ({ env, req, redirect }, next) => {
  if (req.header("host") !== env.link.host) return new Response(null, { status: 421 });
  if (req.header("x-forwarded-proto") !== "https") {
    const { pathname, search } = new URL(req.url);
    return redirect(`https://${env.link.host}${pathname}${search}`, 308);
  }
  await next();
});

const privately = defineMiddleware<DoorEnv>(async (context, next) => {
  await next();
  const { headers } = context.res;
  headers.set("strict-transport-security", "max-age=31536000");
  headers.set("x-robots-tag", "noindex");
  if (context.req.path.startsWith("/api/")) {
    headers.set("cache-control", "private, no-store, no-transform");
  }
});

const front = (origin: string, computerId: string) =>
  `<head><meta name="${doorName}" content="${origin}/open/${computerId}" />`;

export function createDoor() {
  const app = new Hono<DoorEnv>();
  app.onError(answerErrors((error, task) => console.error(`${task} failed`, error)));
  app.use(privately);
  app.use(toItself);

  const clipAddress = createClips();
  const shown = "/api/shown/:pass";
  app.use(`${shown}/topics/:topicId/*`, requireShown);
  for (const path of new Set(mediaRoutes.routes.map((route) => route.path))) {
    app.get(`${shown}${path}`, async (context) => {
      const { env, req, var: known } = context;
      const file = req.path.slice(req.path.indexOf("/topics/"));
      const answered = await passOn(context, file);
      if (isVideo(answered)) {
        await answered.body?.cancel();
        const whole = await askInside(env, file);
        return context.redirect(await clipAddress(env.daemon, env.link, known.visitId, whole));
      }
      if (answered.headers.has("content-security-policy")) allowClips(answered.headers, env.link);
      return answered;
    });
  }

  app.use("/api/*", requireOwnPage);
  app.post("/api/visit", async (context) => {
    const { token, now, account } = context.env.daemon;
    const { data } = oneUseCodeSchema.safeParse(await context.req.json().catch(() => undefined));
    if (!data) throw new DaemonError("invalid_input");
    const { visitId } = await account.enter(data.code);
    const expiresAt = later(now(), visitHours);
    const pass = `${visitId}.${signPass(token, visitPurpose(visitId), expiresAt)}`;
    setCookie(context, visitCookie, pass, {
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Strict",
      expires: new Date(expiresAt),
    });
    return context.body(null, 204);
  });

  app.use("/api/*", requireVisit);
  for (const route of reachable) {
    const [method = "", path = ""] = route.split(" ");
    app.on(method, `/api${path}`, (context) => passOn(context, inner(context)));
  }
  app.get("/api/events", async (context) => {
    const { env, var: known } = context;
    const answered = await passOn(context, "/events");
    if (!answered.body) return answered;
    const isOpen = () => env.daemon.account.isVisitOpen(known.visitId);
    return new Response(whileOpen(answered.body, isOpen, env.beat), answered);
  });
  app.post("/api/topics/:topicId/media-ticket", async (context) => {
    const { daemon } = context.env;
    const { topicId } = context.req.param();
    const answered = await passOn(context, inner(context));
    if (!answered.ok) return answered;
    const { expiresAt } = mediaTicketSchema.parse(await answered.json());
    const { visitId } = context.var;
    const signed = signPass(daemon.token, shownPurpose(visitId, topicId), expiresAt);
    const path = `/api/shown/${visitId}.${signed}/topics/${topicId}`;
    return context.json(mediaTicketSchema.parse({ path, expiresAt }));
  });
  app.all("/api/*", () => {
    throw new DaemonError("not_found");
  });

  app.all("*", async ({ env, req }) => {
    const page = await env.page(new Request(req.url, { method: req.method }));
    if (!page.headers.get("content-type")?.startsWith("text/html")) return page;
    const { origin, computerId } = env.link;
    const html = (await page.text()).replace("<head>", front(origin, computerId));
    const headers = new Headers(page.headers);
    headers.delete("content-length");
    headers.set("cache-control", "no-cache, no-transform");
    allowClips(headers, env.link);
    return new Response(req.method === "HEAD" ? null : html, { status: page.status, headers });
  });
  return app;
}
