import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readReferences, usersOf, type Reference } from "./check-changed-references.ts";
import { machineLock, releaseLock, waitForLock } from "./machine-lock.ts";

export interface WorkspacePackage {
  name: string;
  directory: string;
  dependencies: readonly string[];
}

export function isDocumentation(path: string) {
  return /\.md$/i.test(path) && !/^apps\/[^/]+\/site\//.test(path);
}

const decidesWhatRuns =
  /^(\.github\/actions\/|\.github\/workflows\/check\.yml$|tooling\/checks\/check-changed(-references)?\.ts$)/;
const checkedByTooling =
  /^(tooling|\.agents|\.github)\/|^(\.oxlintrc\.json|\.oxfmtrc\.json|knip\.jsonc|lefthook\.yml)$/;

function directoryOf(path: string) {
  if (path.startsWith("tooling/studio/")) return "tooling/studio";
  if (checkedByTooling.test(path)) return "tooling";
  return /^(apps\/[^/]+\/[^/]+|packages\/[^/]+)\//.exec(path)?.[1];
}

export function affectedPackages(
  changed: readonly string[],
  workspace: readonly WorkspacePackage[],
  references: readonly Reference[] = [],
) {
  const selected = new Set<string>();
  const paths = changed.filter((path) => !isDocumentation(path));
  if (paths.some((path) => decidesWhatRuns.test(path))) return "full" as const;
  for (const path of paths.flatMap((path) => [path, ...usersOf(path, references)])) {
    const owner = workspace.find((pkg) => pkg.directory === directoryOf(path));
    if (!owner) return "full" as const;
    selected.add(owner.name);
  }

  let previousSize;
  do {
    previousSize = selected.size;
    for (const pkg of workspace) {
      if (pkg.dependencies.some((name) => selected.has(name))) selected.add(pkg.name);
    }
  } while (previousSize !== selected.size);

  return workspace.filter(({ name }) => selected.has(name)).map(({ name }) => name);
}

export const shards = [
  "repo",
  "shared",
  "tastik-web-chromium-1",
  "tastik-web-chromium-2",
  "tastik-web-webkit-1",
  "tastik-web-webkit-2",
  "tastik",
  "tastik-mobile",
  "capshug",
  "capshug-mobile",
  "porcelain",
  "porcelain-mobile",
  "porcelain-web",
  "porcelain-web-webkit",
] as const;
export type Shard = (typeof shards)[number];
type PackageShard = Exclude<Shard, "repo">;

function isShard(name: string): name is Shard {
  return (shards as readonly string[]).includes(name);
}

const typecheckAndTest = ["typecheck", "test"] as const;

const packageShards: Record<
  PackageShard,
  { owns: (directory: string) => boolean; scripts: readonly string[] }
> = {
  shared: {
    owns: (directory) => /^(tooling$|tooling\/|packages\/)/.test(directory),
    scripts: typecheckAndTest,
  },
  "tastik-web-chromium-1": {
    owns: (directory) => directory === "apps/tastik/web",
    scripts: ["typecheck", "test:unit", "test:chromium:1", "test:builds"],
  },
  "tastik-web-chromium-2": {
    owns: (directory) => directory === "apps/tastik/web",
    scripts: ["test:chromium:2"],
  },
  "tastik-web-webkit-1": {
    owns: (directory) => directory === "apps/tastik/web",
    scripts: ["test:webkit:1"],
  },
  "tastik-web-webkit-2": {
    owns: (directory) => directory === "apps/tastik/web",
    scripts: ["test:webkit:2"],
  },
  tastik: {
    owns: (directory) =>
      directory.startsWith("apps/tastik/") &&
      directory !== "apps/tastik/web" &&
      directory !== "apps/tastik/mobile",
    scripts: typecheckAndTest,
  },
  "tastik-mobile": {
    owns: (directory) => directory === "apps/tastik/mobile",
    scripts: typecheckAndTest,
  },
  capshug: {
    owns: (directory) =>
      directory.startsWith("apps/capshug/") && directory !== "apps/capshug/mobile",
    scripts: typecheckAndTest,
  },
  "capshug-mobile": {
    owns: (directory) => directory === "apps/capshug/mobile",
    scripts: typecheckAndTest,
  },
  porcelain: {
    owns: (directory) =>
      directory.startsWith("apps/porcelain/") &&
      directory !== "apps/porcelain/web" &&
      directory !== "apps/porcelain/mobile",
    scripts: typecheckAndTest,
  },
  "porcelain-mobile": {
    owns: (directory) => directory === "apps/porcelain/mobile",
    scripts: typecheckAndTest,
  },
  "porcelain-web": {
    owns: (directory) => directory === "apps/porcelain/web",
    scripts: typecheckAndTest,
  },
  "porcelain-web-webkit": {
    owns: (directory) => directory === "apps/porcelain/web",
    scripts: ["test:webkit"],
  },
};

export function shardsOf({ name, directory }: WorkspacePackage) {
  const owners = shards
    .filter((shard): shard is PackageShard => shard !== "repo")
    .filter((shard) => packageShards[shard].owns(directory));
  if (!owners.length) {
    throw new Error(
      `${name} (${directory}) has no CI shard, so CI would never typecheck or test it. Add a rule for its directory to packageShards in tooling/checks/check-changed.ts; give a new product its own shard.`,
    );
  }
  return owners.map((shard) => ({ shard, scripts: packageShards[shard].scripts }));
}

export function planShards(
  selected: readonly string[] | "full",
  workspace: readonly WorkspacePackage[],
) {
  const packages = workspace.filter(
    ({ name, directory }) => directory !== "" && (selected === "full" || selected.includes(name)),
  );
  return shards
    .map((shard) => ({
      shard,
      packages: packages
        .filter((pkg) => shardsOf(pkg).some((owner) => owner.shard === shard))
        .map(({ name }) => name),
    }))
    .filter(({ shard, packages }) => shard === "repo" || packages.length > 0);
}

const root = resolve(import.meta.dirname, "../..");

function command(file: string, args: string[]) {
  return execFileSync(file, args, { cwd: root, encoding: "utf8" });
}

export function readWorkspace(): WorkspacePackage[] {
  const projects = JSON.parse(command("pnpm", ["-r", "list", "--depth", "-1", "--json"])) as {
    name: string;
    path: string;
  }[];
  const namesByPath = new Map(projects.map((pkg) => [pkg.path, pkg.name]));
  return projects.map((pkg) => {
    const manifest = JSON.parse(readFileSync(join(pkg.path, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const dependencies = [
      manifest.dependencies,
      manifest.devDependencies,
      manifest.optionalDependencies,
      manifest.peerDependencies,
    ]
      .flatMap((group) => Object.entries(group ?? {}))
      .map(([name, version]) => {
        if (!version.startsWith("workspace:")) return name;
        const target = version.slice("workspace:".length);
        if (target.startsWith(".")) return namesByPath.get(resolve(pkg.path, target)) ?? name;
        const versionSeparator = target.lastIndexOf("@");
        return versionSeparator > 0 ? target.slice(0, versionSeparator) : name;
      });
    return { name: pkg.name, directory: relative(root, pkg.path), dependencies };
  });
}

function runPnpm(...args: string[]) {
  execFileSync("pnpm", args, { cwd: root, stdio: "inherit" });
}

function changedPaths(base: string) {
  return [
    ...command("git", ["diff", "--name-only", "-z", "--no-renames", base, "--"]).split("\0"),
    ...command("git", ["ls-files", "--others", "--exclude-standard", "-z"]).split("\0"),
  ].filter(Boolean);
}

function mergeBase(baseRef: string) {
  try {
    return execFileSync("git", ["merge-base", baseRef, "HEAD"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

interface Selection {
  packages: readonly string[] | "full";
  reason: string;
}

const baseRef = "origin/main";

function select(workspace: readonly WorkspacePackage[], full: boolean): Selection {
  if (full) return { packages: "full", reason: "Running the full check." };
  const base = mergeBase(baseRef);
  if (!base) {
    return {
      packages: "full",
      reason: `Running the full check because there is no merge base with ${baseRef}.`,
    };
  }
  const paths = changedPaths(base);
  const references = readReferences(
    root,
    workspace.map(({ directory }) => directory),
  );
  const packages = affectedPackages(paths, workspace, references);
  if (packages === "full") {
    return {
      packages,
      reason:
        "Running the full check because the changes include files every package depends on, or that decide what runs.",
    };
  }
  if (!packages.length) {
    return {
      packages,
      reason: `No affected packages since ${base.slice(0, 7)}. Running repository lint, format and tooling checks.`,
    };
  }
  return {
    packages,
    reason: `Checking the packages changed since ${base.slice(0, 7)} and their dependents: ${packages.join(", ")}`,
  };
}

function runScripts(packages: readonly string[], scripts: readonly string[]) {
  if (!packages.length) return;
  const filters = packages.flatMap((name) => ["--filter", name]);
  for (const script of scripts) runPnpm("-r", ...filters, "--if-present", "run", script);
}

function checkRepository() {
  runPnpm("lint");
  runPnpm("format:check");
  runPnpm("--filter", "@quintal/tooling", "run", "test");
}

async function holdMachineCheckLock() {
  const lock = machineLock("check-changed");
  const owner = `${root} ${process.pid}`;
  await waitForLock(
    lock,
    { pid: process.pid, owner, command: `pnpm check:changed in ${root}` },
    {
      onWait: ({ pid, command }) =>
        console.log(
          `Waiting for ${command} (pid ${pid}) to finish, so the two runs don't compete for CPUs.`,
        ),
    },
  );
  process.once("exit", () => releaseLock(lock, owner));
}

export async function checkChanged() {
  const workspace = readWorkspace();
  const { packages, reason } = select(workspace, false);
  console.log(reason);
  if (packages === "full" || packages.length > 0) await holdMachineCheckLock();
  if (packages === "full") {
    runPnpm("check");
    return;
  }
  checkRepository();
  runScripts(packages, typecheckAndTest);
}

export function planCi(full: boolean) {
  const workspace = readWorkspace();
  const { packages, reason } = select(workspace, full);
  console.error(reason);
  return planShards(packages, workspace).map(({ shard }) => shard);
}

export function checkShard(shard: Shard, full: boolean) {
  const workspace = readWorkspace();
  const { packages, reason } = select(workspace, full);
  console.log(reason);
  if (shard === "repo") {
    checkRepository();
    return;
  }
  const work = planShards(packages, workspace).find((planned) => planned.shard === shard);
  if (!work) {
    console.log(`Nothing in the ${shard} shard is affected.`);
    return;
  }
  const { scripts } = packageShards[shard];
  console.log(`Checking the ${shard} shard (${scripts.join(", ")}): ${work.packages.join(", ")}`);
  runScripts(work.packages, scripts);
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      plan: { type: "boolean", default: false },
      shard: { type: "string" },
      full: { type: "boolean", default: false },
    },
  });
  try {
    if (values.plan) {
      console.log(JSON.stringify(planCi(values.full)));
    } else if (values.shard !== undefined) {
      if (!isShard(values.shard)) {
        throw new Error(`Unknown shard "${values.shard}". Use one of: ${shards.join(", ")}.`);
      }
      checkShard(values.shard, values.full);
    } else {
      await checkChanged();
    }
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status) process.exitCode = status;
    else throw error;
  }
}
