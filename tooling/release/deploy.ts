import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";
import { parse } from "jsonc-parser";
import { requireMainByHand } from "./plan.ts";
import { deployed, environments, type Deployed, type Environment } from "./products.ts";

/**
 * The one way to deploy a product's server (with its web app) or site, used by the release
 * workflow and, for production only in an emergency, by hand. A server deploy records a D1 restore
 * point and the live version, applies the migrations, deploys with the commit in /api/health, and
 * proves the new code answers. When the proof fails it rolls the Worker back to the version that
 * was live, if that version answered before the migration; the database stays as it is, because a
 * restore erases every write after it.
 */

export type DeployOptions =
  | {
      readonly surface: "server";
      readonly app: Deployed;
      readonly env: Environment;
      readonly ownerApprovedEmergency: boolean;
      readonly rehearseRollback: boolean;
    }
  | {
      readonly surface: "site";
      readonly app: Deployed;
      readonly ownerApprovedEmergency: boolean;
      readonly rehearsal: boolean;
    };

const usage = `Usage:
  node tooling/release/deploy.ts server --app <tastik|capshug|porcelain> --env <preview|production> [--rehearse-rollback] [--owner-approved-emergency]
  node tooling/release/deploy.ts site --app <tastik|capshug|porcelain> [--rehearsal] [--owner-approved-emergency]`;

export function parseDeployArgs(argv: readonly string[]): DeployOptions {
  const {
    positionals,
    values: { app, env, ...flags },
  } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      app: { type: "string" },
      env: { type: "string" },
      "owner-approved-emergency": { type: "boolean", default: false },
      "rehearse-rollback": { type: "boolean", default: false },
      rehearsal: { type: "boolean", default: false },
    },
  });
  const [surface] = positionals;
  if (positionals.length !== 1) throw new Error(`Name one thing to deploy. ${usage}`);
  if (!deployed.includes(app as Deployed))
    throw new Error(`Name the product with --app ${deployed.join(" or ")}. ${usage}`);
  const ownerApprovedEmergency = flags["owner-approved-emergency"];
  if (surface === "server") {
    if (!environments.includes(env as Environment))
      throw new Error(`Name the environment with --env ${environments.join(" or ")}. ${usage}`);
    if (flags.rehearsal)
      throw new Error(`--rehearsal is for the site; a server rehearsal is --env preview.`);
    if (flags["rehearse-rollback"] && env !== "preview")
      throw new Error(
        "--rehearse-rollback fails the smoke test on purpose to prove the rollback, so it runs only against Preview.",
      );
    return {
      surface,
      app: app as Deployed,
      env: env as Environment,
      ownerApprovedEmergency,
      rehearseRollback: flags["rehearse-rollback"],
    };
  }
  if (surface === "site") {
    if (env !== undefined || flags["rehearse-rollback"])
      throw new Error(
        `A site has one environment, production; rehearse it with --rehearsal, which builds and checks without deploying. ${usage}`,
      );
    return {
      surface,
      app: app as Deployed,
      ownerApprovedEmergency,
      rehearsal: flags.rehearsal,
    };
  }
  throw new Error(`Name what to deploy: server or site. ${usage}`);
}

/** Whether this deploy may run here: production deploys come from the release workflow. */
export function deployRefusal(
  options: DeployOptions,
  shell: Readonly<Record<string, string | undefined>>,
  dirty: boolean,
): string | undefined {
  const production =
    options.surface === "server" ? options.env === "production" : !options.rehearsal;
  if (production && shell.CI !== "true" && !options.ownerApprovedEmergency)
    return `A production deploy reaches people, so it runs from the release workflow after the owner approves it (see .agents/skills/release/SKILL.md). By hand it is the emergency route: pass --owner-approved-emergency only after the owner approved this deploy.`;
  if (dirty && (production || shell.CI === "true"))
    return "The working tree has uncommitted changes, so /api/health would name a commit that isn't what's deployed. Deploy a clean checkout of the released commit; in the workflow, find the step that changed a tracked file.";
  return undefined;
}

export interface Result {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

export interface Tools {
  /** Runs a command in `cwd`; output is captured when `capture` is set and shown otherwise. */
  readonly run: (
    command: string,
    args: readonly string[],
    options: { cwd: URL; capture?: boolean },
  ) => Result;
  readonly fetch: (url: string) => Promise<{ status: number; text: () => Promise<string> }>;
  readonly wait: (milliseconds: number) => Promise<void>;
  readonly log: (line: string) => void;
  readonly summary: (markdown: string) => void;
  /** Sets a step output, such as the URL the GitHub environment links to. */
  readonly output: (name: string, value: string) => void;
}

export interface Release {
  readonly server: URL;
  readonly site: URL;
  readonly version: string;
  readonly commit: string;
  /** The built index.html of the web app the Worker serves, when it serves one. */
  readonly webIndex?: string;
}

/** What each server proves after a deploy: an address that needs a sign-in, and its web app's. */
const proofs = {
  tastik: { signedIn: "/api/subscription", web: { page: "/app/", built: "web/dist/index.html" } },
  capshug: { signedIn: "/api/subscription", web: undefined },
  porcelain: {
    signedIn: "/api/computers",
    web: { page: "/app/", built: "web/dist/index.html" },
  },
} as const satisfies Record<
  Deployed,
  { signedIn: string; web: { page: string; built: string } | undefined }
>;

interface WranglerEnvironment {
  vars?: { ORIGIN?: string; KEEP_EMAILS?: string };
  secrets?: { required?: string[] };
  d1_databases?: { database_name: string }[];
  routes?: { pattern: string; custom_domain?: boolean }[];
}

export function readWrangler(directory: URL): WranglerEnvironment & {
  env?: Record<string, WranglerEnvironment>;
} {
  return parse(
    readFileSync(new URL("wrangler.jsonc", directory), "utf8"),
  ) as WranglerEnvironment & {
    env?: Record<string, WranglerEnvironment>;
  };
}

const pollEvery = 5_000;
const pollFor = 120_000;

function wrangler(tools: Tools, cwd: URL, args: readonly string[], capture = false) {
  return tools.run("pnpm", ["exec", "wrangler", ...args], { cwd, capture });
}

/** The version serving all of the Worker's traffic now, or undefined when it has never deployed. */
export function liveVersion(tools: Tools, cwd: URL, envArgs: readonly string[]) {
  const result = wrangler(tools, cwd, ["deployments", "status", ...envArgs, "--json"], true);
  if (result.status !== 0) {
    if (/no deployments|does not exist|\[code: 10007\]/i.test(result.stderr + result.stdout))
      return undefined;
    throw new Error(
      `Couldn't read the live version, so a rollback would have nowhere to go; nothing was changed.\n${result.stderr}`,
    );
  }
  const deployment = JSON.parse(result.stdout) as {
    versions: { version_id: string; percentage: number }[];
  };
  return [...deployment.versions].sort((a, b) => b.percentage - a.percentage)[0]?.version_id;
}

/** Polls `check` until it passes or two minutes go by, since a deploy takes seconds to reach every location. */
async function settle(tools: Tools, check: () => Promise<string | undefined>) {
  let problem: string | undefined;
  for (let waited = 0; waited <= pollFor; waited += pollEvery) {
    problem = await check().catch((error: unknown) =>
      error instanceof Error ? error.message : String(error),
    );
    if (problem === undefined) return undefined;
    if (waited < pollFor) await tools.wait(pollEvery);
  }
  return problem;
}

async function serverSmokeProblem(
  tools: Tools,
  app: Deployed,
  origin: string,
  expected: { version: string; commit: string },
  webIndex: string | undefined,
): Promise<string | undefined> {
  const health = await settle(tools, async () => {
    const response = await tools.fetch(`${origin}/api/health`);
    const body = await response.text();
    const answer = response.status === 200 ? (JSON.parse(body) as Record<string, unknown>) : {};
    return answer.version === expected.version && answer.commit === expected.commit
      ? undefined
      : `${origin}/api/health answered ${response.status} ${body}, not version ${expected.version} at commit ${expected.commit}`;
  });
  if (health) return health;
  const { signedIn, web } = proofs[app];
  const signedOut = await tools.fetch(`${origin}${signedIn}`);
  if (signedOut.status !== 401)
    return `${origin}${signedIn} without a session answered ${signedOut.status}, not 401, so the API's routes or sign-in are broken`;
  if (webIndex !== undefined && web !== undefined) {
    const script = /<script[^>]+src="([^"]+)"/.exec(webIndex)?.[1];
    // The page can reach a location after the API does: Tastik's first production deploy read the previous build's page 2 s after /api/health passed.
    return settle(tools, async () => {
      const answered = await tools.fetch(`${origin}${web.page}`);
      const page = await answered.text();
      return answered.status === 200 && script !== undefined && page.includes(script)
        ? undefined
        : `${origin}${web.page} answered ${answered.status} without this build's ${script ?? "script"}, so the web app isn't the one just built`;
    });
  }
  return undefined;
}

export async function siteSmokeProblem(tools: Tools, origin: string) {
  return settle(tools, async () => {
    const failures: string[] = [];
    for (const path of ["/", "/pt-BR", "/privacy"]) {
      const response = await tools.fetch(`${origin}${path}`);
      if (response.status !== 200) failures.push(`${origin}${path} answered ${response.status}`);
    }
    return failures.length ? failures.join("; ") : undefined;
  });
}

/** Where a failed deploy goes back to: the version that was live, when it was known to work. */
type RollbackTarget = { readonly version: string } | { readonly none: string };

const firstDeploy: RollbackTarget = {
  none: "This was the Worker's first deploy, so there is no earlier version to roll back to: the failing version is still live. Fix forward, or remove its routes in the Cloudflare dashboard.",
};

function rollBack(
  tools: Tools,
  cwd: URL,
  envArgs: readonly string[],
  target: RollbackTarget,
  reason: string,
) {
  if ("none" in target) return target.none;
  const live = target.version;
  wrangler(tools, cwd, ["rollback", live, ...envArgs, "--yes", "--message", reason]);
  const now = liveVersion(tools, cwd, envArgs);
  return now === live
    ? `Rolled the Worker back to ${live}, the version that was live before.`
    : `The rollback to ${live} didn't take: Cloudflare reports ${now ?? "no version"} live. Wrangler can't roll back across a Durable Object migration, so if this release added one, fix forward; otherwise an API error stopped it (the log above says which), so run \`pnpm exec wrangler rollback ${live} ${envArgs.join(" ")}\` from the product's folder now.`;
}

/**
 * Handles a deploy that exited non-zero. `wrangler deploy` activates the new version before it
 * attaches routes, custom domains and cron triggers, so the new version may be live anyway: then
 * this returns undefined, and the caller checks and rolls it back like a failed smoke test.
 * Otherwise it returns the summary line.
 */
function failedDeploy(
  tools: Tools,
  cwd: URL,
  envArgs: readonly string[],
  live: string | undefined,
  stillServes: string,
) {
  let now: string | undefined;
  try {
    now = liveVersion(tools, cwd, envArgs);
  } catch {
    return `- Deploy failed, and Cloudflare didn't say which version is live now. Run \`pnpm exec wrangler deployments status ${envArgs.join(" ")}\` from the product's folder: if it isn't ${live ?? "empty"}, the new version went live without its routes or triggers.`;
  }
  if (now === live)
    return live === undefined
      ? "- Deploy failed before anything went live: the Worker still has no version."
      : `- Deploy failed before the new version went live: ${live} still serves${stillServes}.`;
  tools.summary(
    `- Deploy failed after ${now ?? "the new version"} went live (Wrangler activates a new version before it attaches routes, custom domains and cron triggers), so it is handled like a failed smoke test.`,
  );
  return undefined;
}

export async function deployServer(
  options: Extract<DeployOptions, { surface: "server" }>,
  release: Omit<Release, "site">,
  tools: Tools,
): Promise<number> {
  const cwd = release.server;
  const config = readWrangler(cwd).env?.[options.env];
  const origin = config?.vars?.ORIGIN;
  const database = config?.d1_databases?.[0]?.database_name;
  if (!origin || !database)
    throw new Error(
      `apps/${options.app}/server/wrangler.jsonc has no ORIGIN or D1 database for ${options.env}.`,
    );
  tools.output("url", origin);
  const envArgs = ["--env", options.env];
  const live = liveVersion(tools, cwd, envArgs);
  // Check under the deployment lock. Another commit may have shipped during the build.
  let previousCommit: string | undefined;
  if (live !== undefined) {
    const health = await tools.fetch(`${origin}/api/health`);
    const before =
      health.status === 200 ? (JSON.parse(await health.text()) as { commit?: unknown }) : undefined;
    // Local Preview builds identify the checkout with a -dirty suffix.
    const reported = typeof before?.commit === "string" ? before.commit : "";
    previousCommit = options.env === "preview" ? reported.replace(/-dirty$/, "") : reported;
    if (!/^[a-f0-9]{40}$/.test(previousCommit))
      throw new Error(
        `Cannot verify the running commit at ${origin}/api/health. Nothing was changed.`,
      );
    const check = tools.run(
      "node",
      ["tooling/migrations/additive.ts", "--app", options.app, "--since", previousCommit],
      { cwd: new URL("../../../", cwd) },
    );
    if (check.status !== 0)
      throw new Error(`Migration check against ${previousCommit} failed. Nothing was changed.`);
  }
  const target: RollbackTarget = live === undefined ? firstDeploy : { version: live };
  const bookmark = wrangler(
    tools,
    cwd,
    ["d1", "time-travel", "info", database, ...envArgs, "--json"],
    true,
  );
  if (bookmark.status !== 0)
    throw new Error(`Couldn't record a D1 restore point; nothing was changed.\n${bookmark.stderr}`);
  const restore = `pnpm exec wrangler d1 time-travel restore ${database} --bookmark=${(JSON.parse(bookmark.stdout) as { bookmark: string }).bookmark} --env ${options.env}`;
  tools.summary(
    [
      `### ${options.app} server, ${options.env}: ${release.version} at ${release.commit}`,
      `- Live before: ${live === undefined ? "nothing (first deploy)" : `${live} at ${previousCommit}`}`,
      `- D1 restore point, only for corrupted data, erasing every write after it: \`${restore}\``,
    ].join("\n"),
  );

  const migrate = wrangler(tools, cwd, ["d1", "migrations", "apply", "DB", ...envArgs, "--remote"]);
  if (migrate.status !== 0) {
    tools.summary(
      "- Migrations failed: D1 rolled back the failing file and kept the earlier ones. Nothing was deployed.",
    );
    return 1;
  }
  const deploy = wrangler(tools, cwd, [
    "deploy",
    ...envArgs,
    "--define",
    `QUINTAL_RELEASE_COMMIT:"${release.commit}"`,
    "--message",
    `${options.app} ${release.version} at ${release.commit}`,
  ]);
  if (deploy.status !== 0) {
    const stopped = failedDeploy(
      tools,
      cwd,
      envArgs,
      live,
      ", on the migrated schema, which only added",
    );
    if (stopped !== undefined) {
      tools.summary(stopped);
      return 1;
    }
  }

  const expected = {
    version: release.version,
    commit: options.rehearseRollback ? `${release.commit} (rehearsed failure)` : release.commit,
  };
  const problem = await serverSmokeProblem(tools, options.app, origin, expected, release.webIndex);
  const passed = `- Smoke test passed: ${origin}/api/health answers ${release.commit}.`;
  if (problem === undefined && deploy.status === 0) {
    tools.summary(passed);
    return 0;
  }
  const outcome = rollBack(
    tools,
    cwd,
    envArgs,
    target,
    `${deploy.status === 0 ? "Smoke test" : "Deploy"} failed for ${release.version} at ${release.commit}`,
  );
  tools.summary(
    [problem === undefined ? passed : `- Smoke test failed: ${problem}`, `- ${outcome}`].join("\n"),
  );
  tools.log(
    `${problem ?? "Deploy failed"}\n${outcome}\nD1 restore point, if data is wrong: ${restore}`,
  );
  return 1;
}

export async function deploySite(
  options: Extract<DeployOptions, { surface: "site" }>,
  product: Release,
  tools: Tools,
): Promise<number> {
  const cwd = product.site;
  const domain = readWrangler(cwd).routes?.find((route) => route.custom_domain)?.pattern;
  if (!domain) throw new Error(`apps/${options.app}/site/wrangler.jsonc has no custom domain.`);
  const origin = `https://${domain}`;
  if (options.rehearsal) {
    const dryRun = wrangler(tools, cwd, ["deploy", "--dry-run"]);
    const problem = dryRun.status === 0 ? await siteSmokeProblem(tools, origin) : "dry run failed";
    tools.summary(
      `### ${options.app} site, rehearsal\n- Built and checked without deploying; ${problem === undefined ? `the live ${origin} passes the smoke test` : `failed: ${problem}`}.`,
    );
    return problem === undefined ? 0 : 1;
  }
  const live = liveVersion(tools, cwd, []);
  const deploy = wrangler(tools, cwd, [
    "deploy",
    "--message",
    `${options.app} ${product.version} at ${product.commit}`,
  ]);
  tools.summary(`### ${options.app} site`);
  if (deploy.status !== 0) {
    const stopped = failedDeploy(tools, cwd, [], live, "");
    if (stopped !== undefined) {
      tools.summary(stopped);
      return 1;
    }
  }
  const problem = await siteSmokeProblem(tools, origin);
  if (problem === undefined && deploy.status === 0) {
    tools.summary(`- Deployed; ${origin} passes the smoke test.`);
    return 0;
  }
  const outcome = rollBack(
    tools,
    cwd,
    [],
    live === undefined ? firstDeploy : { version: live },
    `${deploy.status === 0 ? "Smoke test" : "Deploy"} failed for ${product.version} at ${product.commit}`,
  );
  tools.summary(
    `- ${problem === undefined ? `${origin} passes the smoke test` : `Smoke test failed: ${problem}`}\n- ${outcome}`,
  );
  tools.log(`${problem ?? "Deploy failed"}\n${outcome}`);
  return 1;
}

if (import.meta.main) {
  const root = new URL("../../", import.meta.url);
  const git = (...args: string[]) =>
    spawnSync("git", args, { cwd: root, encoding: "utf8" }).stdout.trim();
  try {
    const options = parseDeployArgs(process.argv.slice(2));
    const dirty = git("status", "--porcelain").length > 0;
    const refusal = deployRefusal(options, process.env, dirty);
    if (refusal) throw new Error(refusal);
    if (options.surface === "server" && options.env === "preview")
      requireMainByHand(root, process.env);
    const app = new URL(`apps/${options.app}/`, root);
    const commit = `${git("rev-parse", "HEAD")}${dirty ? "-dirty" : ""}`;
    const summaryFile = process.env.GITHUB_STEP_SUMMARY;
    const tools: Tools = {
      run: (command, args, { cwd, capture }) => {
        const result = spawnSync(command, args, {
          cwd,
          encoding: "utf8",
          stdio: capture ? "pipe" : "inherit",
        });
        return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
      },
      fetch: (url) => fetch(url, { redirect: "manual", headers: { "cache-control": "no-cache" } }),
      wait: async (milliseconds) => {
        await setTimeout(milliseconds);
      },
      log: (line) => console.error(line),
      summary: (markdown) => {
        console.log(markdown);
        if (summaryFile) appendFileSync(summaryFile, `${markdown}\n`);
      },
      output: (name, value) => {
        if (process.env.GITHUB_OUTPUT)
          appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
      },
    };
    const web = options.surface === "server" ? proofs[options.app].web : undefined;
    const release: Release = {
      server: new URL("server/", app),
      site: new URL("site/", app),
      version: (
        JSON.parse(readFileSync(new URL("contracts/src/app-version.json", app), "utf8")) as {
          version: string;
        }
      ).version,
      commit,
      webIndex: web && readFileSync(new URL(web.built, app), "utf8"),
    };
    process.exitCode =
      options.surface === "server"
        ? await deployServer(options, release, tools)
        : await deploySite(options, release, tools);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
