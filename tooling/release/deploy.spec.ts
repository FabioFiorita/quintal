import { expect, test } from "vitest";
import {
  deployRefusal,
  deployServer,
  deploySite,
  parseDeployArgs,
  type DeployOptions,
  type Release,
  type Result,
  type Tools,
} from "./deploy.ts";

const apps = new URL("../../apps/", import.meta.url);
const commit = "0123456789abcdef0123456789abcdef01234567";
const previous = "a".repeat(40);
const tastik: Release = {
  server: new URL("tastik/server/", apps),
  site: new URL("tastik/site/", apps),
  version: "5.0.1",
  commit,
  webIndex: '<script type="module" crossorigin src="/app/assets/index-abc123.js"></script>',
};
function serverOptions(argv: string[]) {
  const options = parseDeployArgs(["server", ...argv]);
  if (options.surface !== "server") throw new Error("expected server options");
  return options;
}

function siteOptions(argv: string[]) {
  const options = parseDeployArgs(["site", ...argv]);
  if (options.surface !== "site") throw new Error("expected site options");
  return options;
}

const production = serverOptions(["--app", "tastik", "--env", "production"]);
const site = siteOptions(["--app", "tastik"]);

interface Fake {
  /** Commits /api/health answers after the deploy, one per request; the last one repeats. */
  health?: string[];
  /** The status /api/health answers before the deploy, from the version that was live. */
  healthBefore?: number;
  commitBefore?: string;
  live?: string | undefined;
  failing?: string;
  /** `wrangler deploy` activates the new version, then fails attaching routes or triggers. */
  deployFailsAfterActivating?: boolean;
  siteStatus?: number;
  /** How many times /app/ still answers the previous build's page after the deploy. */
  staleWebApp?: number;
}

function fakeTools(fake: Fake) {
  const {
    health = [commit],
    healthBefore = 200,
    failing,
    siteStatus = 200,
    staleWebApp = 0,
  } = fake;
  // An explicit `live: undefined` is a Worker that never deployed.
  const live = "live" in fake ? fake.live : "version-before";
  const commands: string[] = [];
  const summary: string[] = [];
  const outputs: Record<string, string> = {};
  let waited = 0;
  let healthAnswers = 0;
  let webAppAnswers = 0;
  let deployed = false;
  let current = live;
  const ok = (stdout = ""): Result => ({ status: 0, stdout, stderr: "" });
  const tools: Tools = {
    run: (command, args) => {
      const line = (command === "node" ? args : args.slice(2)).join(" ");
      commands.push(line);
      if (line.startsWith("deploy ") && fake.deployFailsAfterActivating) {
        deployed = true;
        current = "version-new";
        return { status: 1, stdout: "", stderr: "failed attaching the custom domain" };
      }
      if (failing !== undefined && line.startsWith(failing))
        return { status: 1, stdout: "", stderr: "failed" };
      if (line.startsWith("deployments status")) {
        return current === undefined
          ? { status: 1, stdout: "", stderr: "The Worker tastik-production has no deployments." }
          : ok(JSON.stringify({ versions: [{ version_id: current, percentage: 100 }] }));
      }
      if (line.startsWith("d1 time-travel info")) return ok(JSON.stringify({ bookmark: "bm-1" }));
      if (line.startsWith("rollback")) current = args[3];
      if (line.startsWith("deploy ") && !line.includes("--dry-run")) {
        deployed = true;
        current = "version-new";
      }
      return ok();
    },
    fetch: async (url) => {
      const { pathname } = new URL(url);
      if (pathname === "/api/health") {
        if (!deployed)
          return {
            status: healthBefore,
            text: async () => JSON.stringify({ commit: fake.commitBefore ?? previous }),
          };
        const answer = health[Math.min(healthAnswers++, health.length - 1)];
        const body = JSON.stringify({ status: "ok", version: "5.0.1", commit: answer });
        return { status: 200, text: async () => body };
      }
      if (pathname === "/api/subscription") return { status: 401, text: async () => "" };
      if (pathname === "/app/") {
        const stale = webAppAnswers++ < staleWebApp;
        const page = stale
          ? '<script src="/app/assets/index-before.js"></script>'
          : tastik.webIndex;
        return { status: 200, text: async () => page ?? "" };
      }
      return { status: siteStatus, text: async () => "" };
    },
    wait: async (milliseconds) => {
      waited += milliseconds;
    },
    log: () => {},
    summary: (markdown) => summary.push(markdown),
    output: (name, value) => {
      outputs[name] = value;
    },
  };
  return {
    tools,
    commands,
    outputs,
    summary: () => summary.join("\n"),
    waited: () => waited,
  };
}

test("records the live version and a D1 restore point, migrates, then deploys with the commit", async () => {
  const fake = fakeTools({});
  expect(await deployServer(production, tastik, fake.tools)).toBe(0);
  expect(fake.commands).toEqual([
    "deployments status --env production --json",
    `tooling/migrations/additive.ts --app tastik --since ${previous}`,
    "d1 time-travel info tastik --env production --json",
    "d1 migrations apply DB --env production --remote",
    `deploy --env production --define QUINTAL_RELEASE_COMMIT:"${commit}" --message tastik 5.0.1 at ${commit}`,
  ]);
  expect(fake.summary()).toContain(
    "`pnpm exec wrangler d1 time-travel restore tastik --bookmark=bm-1 --env production`",
  );
  expect(fake.summary()).toContain("Smoke test passed");
  expect(fake.outputs).toEqual({ url: "https://tastik.fabiofiorita.com" });
});

test("waits for the new version to reach the edge before judging it", async () => {
  const fake = fakeTools({ health: ["older", "older", commit] });
  expect(await deployServer(production, tastik, fake.tools)).toBe(0);
  expect(fake.waited()).toBe(10_000);
  expect(fake.commands.some((line) => line.startsWith("rollback"))).toBe(false);
});

test("waits for the web app at /app/ to be the one just built, since its page can reach the edge after the API", async () => {
  const fake = fakeTools({ staleWebApp: 2 });
  expect(await deployServer(production, tastik, fake.tools)).toBe(0);
  expect(fake.waited()).toBe(10_000);
  expect(fake.commands.some((line) => line.startsWith("rollback"))).toBe(false);
});

test("rolls the Worker back when /app/ never serves the web app just built", async () => {
  const fake = fakeTools({ staleWebApp: Number.POSITIVE_INFINITY });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.waited()).toBe(120_000);
  expect(fake.commands.some((line) => line.startsWith("rollback version-before "))).toBe(true);
  expect(fake.summary()).toContain("so the web app isn't the one just built");
});

test("rolls the Worker back to the version that was live when the new one never answers", async () => {
  const fake = fakeTools({ health: ["older"] });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.waited()).toBe(120_000);
  expect(fake.commands.slice(5)).toEqual([
    `rollback version-before --env production --yes --message Smoke test failed for 5.0.1 at ${commit}`,
    "deployments status --env production --json",
  ]);
  expect(fake.summary()).toContain("Rolled the Worker back to version-before");
  expect(fake.summary()).not.toContain("Cloudflare reports");
});

test("says so, with the likely causes and the command, when Wrangler leaves the new version live", async () => {
  const fake = fakeTools({ health: ["older"], failing: "rollback" });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.summary()).toContain(
    "The rollback to version-before didn't take: Cloudflare reports version-new live.",
  );
  expect(fake.summary()).toContain("Durable Object migration");
  expect(fake.summary()).not.toContain("secret");
  expect(fake.summary()).toContain("`pnpm exec wrangler rollback version-before --env production`");
});

test("stops before changing D1 if the running commit cannot be verified", async () => {
  const fake = fakeTools({ healthBefore: 503 });
  await expect(deployServer(production, tastik, fake.tools)).rejects.toThrow("Cannot verify");
  expect(fake.commands).toEqual(["deployments status --env production --json"]);
});

test("only development accepts the base commit of a local build", async () => {
  const fake = fakeTools({ commitBefore: `${previous}-dirty` });
  await expect(deployServer(production, tastik, fake.tools)).rejects.toThrow("Cannot verify");
  const development = serverOptions(["--app", "tastik", "--env", "development"]);
  expect(await deployServer(development, tastik, fake.tools)).toBe(0);
  expect(fake.commands).toContain(
    `tooling/migrations/additive.ts --app tastik --since ${previous}`,
  );
});

test("a failed migration check stops the deploy before any writes", async () => {
  const fake = fakeTools({ failing: "tooling/migrations/additive.ts" });
  await expect(deployServer(production, tastik, fake.tools)).rejects.toThrow("Migration check");
  expect(fake.commands).toEqual([
    "deployments status --env production --json",
    `tooling/migrations/additive.ts --app tastik --since ${previous}`,
  ]);
});

test("a deploy that fails before the new version goes live leaves the previous one serving", async () => {
  const fake = fakeTools({ failing: "deploy " });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.commands.slice(5)).toEqual(["deployments status --env production --json"]);
  expect(fake.summary()).toContain(
    "Deploy failed before the new version went live: version-before still serves",
  );
});

test("a deploy that fails after the new version went live is smoke tested and rolled back", async () => {
  const fake = fakeTools({ deployFailsAfterActivating: true });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.commands.slice(5)).toEqual([
    "deployments status --env production --json",
    `rollback version-before --env production --yes --message Deploy failed for 5.0.1 at ${commit}`,
    "deployments status --env production --json",
  ]);
  expect(fake.summary()).toContain(
    "Deploy failed after version-new went live (Wrangler activates a new version before it attaches routes, custom domains and cron triggers), so it is handled like a failed smoke test.",
  );
  expect(fake.summary()).toContain("Smoke test passed");
  expect(fake.summary()).toContain("Rolled the Worker back to version-before");
});

test("says the failing version stays live when the Worker had nothing to roll back to", async () => {
  const fake = fakeTools({ health: ["older"], live: undefined });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.commands.some((line) => line.startsWith("rollback"))).toBe(false);
  expect(fake.summary()).toContain("first deploy");
  expect(fake.summary()).toContain("the failing version is still live");
});

test("a rehearsed failure on development deploys, fails its smoke test and rolls back for real", async () => {
  const rehearsal = serverOptions([
    "--app",
    "tastik",
    "--env",
    "development",
    "--rehearse-rollback",
  ]);
  const fake = fakeTools({});
  expect(await deployServer(rehearsal, tastik, fake.tools)).toBe(1);
  expect(fake.commands).toContain(
    `rollback version-before --env development --yes --message Smoke test failed for 5.0.1 at ${commit}`,
  );
  expect(fake.summary()).toContain("(rehearsed failure)");
});

test("stops before deploying when a migration fails", async () => {
  const fake = fakeTools({ failing: "d1 migrations apply" });
  expect(await deployServer(production, tastik, fake.tools)).toBe(1);
  expect(fake.commands.some((line) => line.startsWith("deploy "))).toBe(false);
  expect(fake.summary()).toContain("Nothing was deployed");
});

test("changes nothing when it can't read the live version or record a restore point", async () => {
  await expect(
    deployServer(production, tastik, fakeTools({ failing: "deployments status" }).tools),
  ).rejects.toThrow("nothing was changed");
  const noBookmark = fakeTools({ failing: "d1 time-travel" });
  await expect(deployServer(production, tastik, noBookmark.tools)).rejects.toThrow(
    "Couldn't record a D1 restore point",
  );
  expect(noBookmark.commands).toHaveLength(3);
});

test("deploys the site and rolls it back when a page stops answering", async () => {
  const passing = fakeTools({});
  expect(await deploySite(site, tastik, passing.tools)).toBe(0);
  const failing = fakeTools({ siteStatus: 500 });
  expect(await deploySite(site, tastik, failing.tools)).toBe(1);
  expect(failing.commands).toContain(
    `rollback version-before --yes --message Smoke test failed for 5.0.1 at ${commit}`,
  );
  expect(failing.summary()).toContain("https://tastik.fabiofiorita.com/pt-BR answered 500");
});

test("rolls the site back when its deploy fails after the new version went live", async () => {
  const fake = fakeTools({ deployFailsAfterActivating: true });
  expect(await deploySite(site, tastik, fake.tools)).toBe(1);
  expect(fake.commands).toContain(
    `rollback version-before --yes --message Deploy failed for 5.0.1 at ${commit}`,
  );
  expect(fake.summary()).toContain("Deploy failed after version-new went live");
});

test("a site rehearsal builds and checks the live site without deploying", async () => {
  const fake = fakeTools({});
  const capshug: Release = {
    ...tastik,
    server: new URL("capshug/server/", apps),
    site: new URL("capshug/site/", apps),
  };
  const rehearsal = siteOptions(["--app", "capshug", "--rehearsal"]);
  expect(await deploySite(rehearsal, capshug, fake.tools)).toBe(0);
  expect(fake.commands).toEqual(["deploy --dry-run"]);
  expect(fake.summary()).toContain("the live https://capshug.fabiofiorita.com passes");
});

test("production deploys come from the release workflow, or by hand only with the owner's emergency approval", () => {
  const byHand = parseDeployArgs([
    "server",
    "--app",
    "capshug",
    "--env",
    "production",
    "--owner-approved-emergency",
  ]);
  expect(deployRefusal(production, {}, false)).toContain("--owner-approved-emergency");
  expect(deployRefusal(site, {}, false)).toContain("release workflow");
  expect(deployRefusal(production, { CI: "true" }, false)).toBeUndefined();
  expect(deployRefusal(byHand, {}, false)).toBeUndefined();
  expect(deployRefusal(production, { CI: "true" }, true)).toContain("uncommitted changes");
  const development: DeployOptions = parseDeployArgs([
    "server",
    "--app=tastik",
    "--env=development",
  ]);
  expect(deployRefusal(development, {}, true)).toBeUndefined();
  expect(deployRefusal(development, { CI: "true" }, true)).toContain("uncommitted changes");
});

test("refuses a rehearsed failure against production and arguments it doesn't know", () => {
  expect(() =>
    parseDeployArgs(["server", "--app", "tastik", "--env", "production", "--rehearse-rollback"]),
  ).toThrow("only against development");
  expect(() => parseDeployArgs(["site", "--app", "tastik", "--env", "development"])).toThrow(
    "A site has one environment",
  );
  expect(() => parseDeployArgs(["server", "--app", "tastik", "--env", "staging"])).toThrow(
    "--env development or production",
  );
  expect(() => parseDeployArgs(["web", "--app", "tastik"])).toThrow("server or site");
  expect(() => parseDeployArgs(["site", "--app", "tastik", "--force"])).toThrow(
    "Unknown option '--force'",
  );
  expect(() => parseDeployArgs(["server", "site", "--app", "tastik"])).toThrow(
    "Name one thing to deploy",
  );
});
