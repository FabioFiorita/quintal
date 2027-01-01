import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Topic } from "@porcelain/contracts";
import { projectSchema, topicSchema } from "@porcelain/contracts";
import { onTestFinished } from "vitest";
import { createDaemonApp } from "./app.ts";
import type { DaemonContext } from "./context.ts";
import type { Account } from "./features/account/account.ts";
import type { AskChecker } from "./checker.ts";
import { DaemonError } from "./errors.ts";
import { openStore } from "./store.ts";

const author = {
  GIT_AUTHOR_NAME: "Ana",
  GIT_AUTHOR_EMAIL: "ana@example.com",
  GIT_COMMITTER_NAME: "Ana",
  GIT_COMMITTER_EMAIL: "ana@example.com",
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};

export const nobodyChose = { claudeFolder: null, codexFolder: null };

export const claudeChecks = { agent: "claude", model: null, effort: null } as const;

export function temporaryFolder() {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "porcelain-test-")));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
}

export function repositoryIn(root: string) {
  mkdirSync(root);
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, ...author },
      stdio: "pipe",
    }).trim();
  function write(path: string, content: string) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  function commit(message: string, files: Record<string, string>) {
    for (const [path, content] of Object.entries(files)) write(path, content);
    git("add", "--all");
    git("commit", "--quiet", `--message=${message}`);
    return git("rev-parse", "HEAD");
  }
  git("init", "--quiet", "--initial-branch=main");
  git("config", "user.name", "Ana");
  git("config", "user.email", "ana@example.com");
  return { root, git, write, commit };
}

export function testRepository() {
  const repository = repositoryIn(join(temporaryFolder(), "repo"));
  const { git, commit } = repository;
  commit("Add the retry limit", {
    "src/retry.ts": "export const limit = 5;\nexport const wait = 100;\n",
    "docs/notes.md": "Notes\n",
  });
  git("switch", "--quiet", "--create", "feature");
  commit("Lower the retry limit", {
    "src/retry.ts": "export const limit = 3;\nexport const wait = 100;\n",
  });
  return repository;
}

const nobody: AskChecker = async () => ({
  checkedBy: null,
  value: null,
  problem: "checker_unavailable",
});

export const noAccount: Account = {
  current: () => undefined,
  state: async () => ({ status: "off" }),
  link: async () => ({ status: "off" }),
  unlink: async () => {},
  ask: async () => {
    throw new DaemonError("not_linked");
  },
  settings: async () => undefined,
  doorKey: async () => undefined,
  resume: async () => {},
  close() {},
};

const keepsNothing: DaemonContext["kept"] = {
  ready: async () => {},
  send: async () => {},
  keepFile: async () => {},
  removeFiles: async () => {},
};

const started = Date.parse("2026-01-05T12:00:00.000Z");

export function testDaemon(changes: Partial<DaemonContext> = {}) {
  let seconds = 0;
  const now = () => new Date(started + seconds++ * 1000).toISOString();
  const store = openStore({ machineId: randomUUID(), now });
  const context: DaemonContext = {
    store,
    heads: { follow: async () => {}, close() {} },
    askChecker: nobody,
    askPullRequest: async () => undefined,
    listPullRequests: async () => [],
    findBuilders: async () => () => [],
    deliver: async () => ({ status: "copy_only" }),
    command: "porcelain",
    token: "a-test-token",
    machine: { name: "Studio" },
    account: noAccount,
    kept: keepsNothing,
    now,
    ...changes,
  };
  const app = createDaemonApp();
  const send = async (method: string, path: string, init: RequestInit = {}) =>
    app.request(`http://daemon.test/api${path}`, { method, ...init }, context);
  const call = (method: string, path: string, body?: unknown) =>
    send(method, path, {
      headers: {
        authorization: `Bearer ${context.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? null : JSON.stringify(body),
    });

  async function review(repoPath: string): Promise<Topic> {
    const project = { name: "Fixture", repoPath };
    const { id: projectId } = projectSchema.parse(
      await (await call("POST", "/projects", project)).json(),
    );
    store.saveProject({ ...store.project(projectId), checker: claudeChecks });
    const topic = { projectId, slug: "retries", title: "Fewer retries", baseRef: "main" };
    return topicSchema.parse(await (await call("POST", "/topics", topic)).json());
  }

  return { app, context, store, send, call, review };
}

export const limitClaim = {
  id: "limit",
  title: "Retries stop at 3",
  statement: "The limit went from 5 to 3.",
  citations: [
    { path: "src/retry.ts", startLine: 1, endLine: 1, excerpt: "export const limit = 3;" },
  ],
};
