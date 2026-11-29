import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

export interface WorkspacePackage {
  name: string;
  directory: string;
  dependencies: readonly string[];
}

export function affectedPackages(paths: readonly string[], workspace: readonly WorkspacePackage[]) {
  const selected = new Set<string>();
  for (const path of paths) {
    const directory = /^(apps\/[^/]+\/[^/]+|packages\/[^/]+)\//.exec(path)?.[1];
    const owner = workspace.find((pkg) => pkg.directory === directory);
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

const root = resolve(import.meta.dirname, "../..");

function command(file: string, args: string[]) {
  return execFileSync(file, args, { cwd: root, encoding: "utf8" });
}

function readWorkspace(): WorkspacePackage[] {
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

export function checkChanged(baseRef = "origin/main") {
  let base: string;
  try {
    base = execFileSync("git", ["merge-base", baseRef, "HEAD"], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    console.log(`Running the full check because there is no merge base with ${baseRef}.`);
    runPnpm("check");
    return;
  }

  const paths = [
    ...command("git", ["diff", "--name-only", "-z", "--no-renames", base, "--"]).split("\0"),
    ...command("git", ["ls-files", "--others", "--exclude-standard", "-z"]).split("\0"),
  ].filter(Boolean);

  const workspace = readWorkspace();
  const selected = affectedPackages(paths, workspace);
  if (selected === "full") {
    console.log(
      "Running the full check because changes include paths outside workspace package directories.",
    );
    runPnpm("check");
    return;
  }

  if (selected.length) {
    const changed = workspace
      .filter(({ directory }) => paths.some((path) => path.startsWith(`${directory}/`)))
      .map(({ name }) => name);
    console.log(`Changed packages since ${base.slice(0, 7)}: ${changed.join(", ")}`);
    console.log(`Checking changed packages and their dependents: ${selected.join(", ")}`);
  } else {
    console.log(
      `No affected packages since ${base.slice(0, 7)}. Running repository lint and format checks.`,
    );
  }
  const filters = selected.flatMap((name) => ["--filter", name]);
  runPnpm("lint");
  runPnpm("format:check");
  if (selected.length) {
    runPnpm("-r", ...filters, "--if-present", "run", "typecheck");
    runPnpm("-r", ...filters, "--if-present", "run", "test");
  }
}

if (import.meta.main) {
  try {
    checkChanged();
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status) process.exitCode = status;
    else throw error;
  }
}
