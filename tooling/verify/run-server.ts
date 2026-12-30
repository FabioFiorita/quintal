import { parseArgs } from "node:util";
import { routeDetails, routeLines } from "./api-routes.ts";
import { localSite } from "./local-sites.ts";
import { movingClock } from "./moving-clock.ts";
import type { OpenServer, TestServer } from "./test-server.ts";

const { values } = parseArgs({
  options: { server: { type: "string" }, port: { type: "string" } },
});
const { open } = (await import(values.server!)) as { open: OpenServer };
const clock = movingClock();
const site = await localSite(Number(values.port));
const server = await open(site.origin);

const password = "correct horse battery";
const days = { yearly: 365, monthly: 30, "free-week": 7 } as const;
type Plan = keyof typeof days;
const signedIn = new Map<string, { id: string; cookie: string }>();

async function person(name: string) {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error("Name a person like ana or bia-2.");
  const email = `${name}@example.com`;
  const known = signedIn.get(name);
  const { id, cookie } = known ?? (await enter(email));
  signedIn.set(name, { id, cookie });
  return { id, email, password, headers: { cookie, origin: site.origin } };
}

async function enter(email: string) {
  const account = { email, password, name: "" };
  const post = (way: string) =>
    server.fetch(
      new Request(`${site.origin}/api/auth/${way}/email`, {
        method: "POST",
        headers: { origin: site.origin, "content-type": "application/json" },
        body: JSON.stringify(account),
      }),
    );
  const back = await post("sign-in");
  const response = back.ok ? back : await post("sign-up");
  if (!response.ok) throw new Error(`${email} can't sign in: ${await response.text()}`);
  const { user } = (await response.json()) as { user: { id: string } };
  const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(";")[0]);
  return { id: user.id, cookie: cookies.join("; ") };
}

function need<Part>(part: Part | undefined, name: string) {
  if (part === undefined) throw new Error(`This server has no ${name}.`);
  return part;
}

async function subscription(store: NonNullable<TestServer["store"]>, [who, plan]: string[]) {
  if (plan === undefined) {
    if (who !== "on" && who !== "off" && who !== "unreachable")
      throw new Error("Use subscription <on|off|unreachable>, or name a person and a plan.");
    store.unreachable = who === "unreachable";
    if (who !== "unreachable") store.subscribeEveryone = who === "on";
    return `Subscriptions are ${who} for everyone.`;
  }
  const { id } = await person(who ?? "");
  store.subscribeEveryone = false;
  if (plan === "ended") {
    store.end(id);
    return `${who}'s subscription ended. Only people with a plan are subscribed now.`;
  }
  if (!Object.hasOwn(days, plan)) throw new Error("Plans: yearly, monthly, free-week, ended.");
  const until = new Date(Date.now() + days[plan as Plan] * 86_400_000).toISOString();
  const period = plan === "monthly" ? "monthly" : "yearly";
  store.subscribe(id, until, "app_store", plan === "free-week", period);
  return `${who} is on ${plan} until ${until}. Only people with a plan are subscribed now.`;
}

const tables = `SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`;

const commands = {
  routes: (words: string[]) => routeLines(server.document, words).join("\n"),
  route: ([method = "", path = ""]: string[]) =>
    routeDetails(server.document, `${method.toUpperCase()} ${path}`),
  person: ([name = ""]: string[]) => person(name),
  async db([sql]: string[]) {
    const { results, meta } = await server.db.prepare(sql ?? tables).all();
    if (sql === undefined) return results.map((row) => (row as { name: string }).name).join("\n");
    const reads = /^\s*(?:select|with|pragma|explain)\b/i.test(sql);
    return reads || results.length > 0 ? results : `${meta.changes} rows changed.`;
  },
  sent: () => server.sent(),
  clock([asked]: string[]) {
    if (asked === undefined) return clock.read();
    clock.move(asked);
    signedIn.clear();
    return clock.read();
  },
  async jobs() {
    await need(server.runJobs, "jobs")();
    return `The jobs ran at ${clock.read()}. See sent and db.`;
  },
  subscription: (args: string[]) => subscription(need(server.store, "subscriptions"), args),
  "ai-answer"([json = ""]: string[]) {
    need(server.aiAnswers, "AI")(JSON.parse(json));
    return "The model answers this next.";
  },
  async reset() {
    await server.reset();
    signedIn.clear();
    clock.move("now");
    return "Everything is empty again, and the clock is back to now.";
  },
};
export type ServerCommand = keyof typeof commands;

async function control(request: Request) {
  const { command, args } = (await request.json()) as { command: ServerCommand; args: string[] };
  try {
    return Response.json({ result: (await commands[command](args)) ?? null });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : String(error) });
  }
}

site.answer(async (request) => {
  const { pathname } = new URL(request.url);
  if (pathname === "/__verify") return control(request);
  const response = await server.fetch(request);
  console.log(`${clock.read()} ${request.method} ${pathname} ${response.status}`);
  return response;
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => void server.dispose().finally(() => process.exit()));
}
