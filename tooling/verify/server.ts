import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { machineLock } from "../checks/machine-lock.ts";
import type { AiCase } from "./ai-cases.ts";
import { withBuildSlot } from "./machine.ts";
import type { ServerCommand } from "./run-server.ts";
import { VerifyCli, type VerifyCommand, type VerifyRun } from "./verify-cli.ts";

export interface ServerApp {
  /** The product's verify.ts, imported by URL so each app's own tsconfig typechecks it. */
  readonly server: URL;
  /** The product's real-ai.ts with the cases for the real model, when it uses AI. */
  readonly realAi?: URL;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = fileURLToPath(new URL("./run-server.ts", import.meta.url));
const signedOut = "nobody";

/** Splits what follows a path: headers as name:value, then JSON or @file for the body. */
async function requestParts(rest: readonly string[]) {
  const headers: Record<string, string> = {};
  let body: string | Buffer<ArrayBuffer> | undefined;
  for (const part of rest) {
    const header = /^([a-z][a-z0-9-]*):(.*)$/i.exec(part);
    if (header) headers[header[1]!.toLowerCase()] = header[2]!;
    else if (body !== undefined) throw new Error("Send one body: JSON, or @file.");
    else if (part.startsWith("@")) body = await readFile(part.slice(1));
    else {
      JSON.parse(part);
      headers["content-type"] ??= "application/json";
      body = part;
    }
  }
  return { headers, body };
}

async function shown(response: Response, took: number) {
  const kind = response.headers.get("content-type") ?? "";
  const bytes = await response.arrayBuffer();
  const text = new TextDecoder().decode(bytes);
  const location = response.headers.get("location");
  const status = [response.status, response.statusText, `${took} ms`, location].filter(Boolean);
  const head = status.join("  ");
  if (bytes.byteLength === 0) return head;
  if (kind.includes("json")) return `${head}\n${JSON.stringify(JSON.parse(text), null, 2)}`;
  return `${head}\n${kind.startsWith("text/") ? text : `${kind}, ${bytes.byteLength} bytes`}`;
}

export class VerifyServer extends VerifyCli {
  readonly #name: string;
  readonly #app: ServerApp;

  constructor(name: string, app: ServerApp) {
    super(join(root, ".verify", `${name}-server`));
    this.#name = name;
    this.#app = app;
  }

  protected async checkDependencies() {
    await access(this.#app.server);
  }

  protected async launch(run: VerifyRun) {
    const server = [script, "--server", this.#app.server.href, "--port", String(run.port)];
    return {
      file: process.execPath,
      args: ["--disable-warning=ExperimentalWarning", ...server],
      cwd: root,
    };
  }

  protected async healthy(run: VerifyRun) {
    return this.#ask(run, "clock", [], AbortSignal.timeout(500)).then(
      () => true,
      () => false,
    );
  }

  async #ask(
    run: VerifyRun,
    command: ServerCommand,
    args: readonly string[],
    signal?: AbortSignal,
  ) {
    const response = await fetch(`${run.url}/__verify`, {
      method: "POST",
      body: JSON.stringify({ command, args }),
      ...(signal && { signal }),
    });
    const { result, error } = (await response.json()) as { result?: unknown; error?: string };
    if (error !== undefined) throw new Error(error);
    return result;
  }

  protected override targetCommands() {
    const run = async (id: string) => {
      const found = await this.readRun(id);
      if (!found) throw new Error(`Run start --run ${id} first.`);
      return found;
    };
    const asks = (command: ServerCommand, usage: string): VerifyCommand => ({
      usage,
      run: async (args, id) => this.#ask(await run(id), command, args),
    });
    return {
      routes: asks("routes", "routes [words]"),
      route: asks("route", "route <METHOD> <path as routes shows it>"),
      as: {
        usage: `as <person|${signedOut}> <METHOD> <path> [header:value]... [json|@file]`,
        run: async ([person, method, path, ...rest]: string[], id: string) => {
          if (!person || !method || !path?.startsWith("/"))
            throw new Error(`Use as <person|${signedOut}> <METHOD> </path> [json].`);
          const { headers: extra, body } = await requestParts(rest);
          const found = await run(id);
          const { headers } = (
            person === signedOut ? { headers: {} } : await this.#ask(found, "person", [person])
          ) as { headers: Record<string, string> };
          const began = performance.now();
          const response = await fetch(found.url + path, {
            method: method.toUpperCase(),
            headers: { ...headers, ...extra },
            redirect: "manual",
            ...(body !== undefined && { body }),
          });
          return shown(response, Math.round(performance.now() - began));
        },
      },
      person: asks("person", "person <name>"),
      db: asks("db", 'db ["<sql>"]'),
      sent: asks("sent", "sent"),
      clock: asks("clock", "clock [2026-03-01T08:00-03:00|+3d|-2h|+15m|now]"),
      jobs: asks("jobs", "jobs"),
      subscription: asks(
        "subscription",
        "subscription <on|off|unreachable> | subscription <person> <yearly|monthly|free-week|ended>",
      ),
      "ai-answer": asks("ai-answer", "ai-answer <json>"),
      reset: asks("reset", "reset"),
      "real-ai": {
        usage: "real-ai [the start of a case's name]...",
        run: async (chosen: string[]) => {
          if (!this.#app.realAi) throw new Error(`${this.#name} has no AI.`);
          const { cases } = (await import(this.#app.realAi.href)) as { cases: readonly AiCase[] };
          const { realAi } = await import("./real-ai.ts");
          // The account's limit on simultaneous requests is shared with the apps.
          return withBuildSlot(machineLock("real-ai"), "the real AI check", () =>
            realAi(this.#name, cases, chosen),
          );
        },
      },
    };
  }
}
