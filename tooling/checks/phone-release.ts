import { execFileSync } from "node:child_process";
import {
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { basename, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import {
  backgroundColors,
  launchBackgroundProblems,
  mobileTokens,
  type LaunchConfig,
} from "../lint/mobile-tokens.ts";
import {
  phoneApps,
  previewEnvProblems,
  productionEnvProblems,
  readEasJson,
  type PhoneApp,
} from "../release/eas-profile.ts";
import { iosEntitlementProblems } from "./ios-entitlements.ts";
import { iosReleaseBuild, iosUpdateProblems } from "./ios-update.ts";

export interface PhoneRelease {
  readonly mobile: URL;
  readonly config: LaunchConfig;
  /** The app's own files that must reach a store build, named by how their paths end. */
  readonly includes: readonly string[];
}

const inEveryRelease = [
  "node_modules/posthog-react-native/dist/posthog-rn.js",
  "apple/src/mobile/native.ts",
  "auth/src/client/adapters/http.ts",
  "import/src/device/mobile.ts",
  "integrations/src/error-reporting/reports.ts",
  "integrations/src/haptics/mobile.ts",
  "integrations/src/mobile/error-reporting.ts",
  "integrations/src/mobile/posthog.ts",
  "integrations/src/review/mobile.ts",
  "integrations/src/speech/mobile.ts",
  "onboarding/src/client/device.ts",
  "subscriptions/src/mobile/purchases/revenuecat.ts",
];

/** The local adapters, samples and developer pages, and the server's rules the local adapters run. */
export const developmentFiles = [
  "development*.ts",
  "dev-tools.tsx",
  "domain.ts",
  "fixtures.ts",
  "local.ts",
  "local.tsx",
  "local-*.ts",
];

const platforms = [
  { name: "ios", label: "iOS" },
  { name: "android", label: "Android" },
] as const;

type Platform = (typeof platforms)[number];

function bundledSources(output: string, platform: Platform["name"]) {
  const maps = join("_expo", "static", "js", platform);
  return globSync("**/*.hbc.map", { cwd: join(output, maps) }).flatMap((map) => {
    const { sources } = JSON.parse(readFileSync(join(output, maps, map), "utf8")) as {
      sources: string[];
    };
    return sources.map((source) => source.replaceAll("\\", "/"));
  });
}

function isDevelopmentFile(path: string) {
  return (
    !path.includes("node_modules/") &&
    developmentFiles.some((name) => posix.matchesGlob(posix.basename(path), name))
  );
}

export function releaseProblems(
  sources: readonly string[],
  includes: readonly string[],
  platform: Platform["label"],
) {
  if (sources.length === 0) return [`The ${platform} export wrote no source map to check.`];
  return [
    ...includes
      .filter((name) => !sources.some((path) => path.endsWith(name)))
      .map((name) => `The ${platform} release bundle is missing ${name}.`),
    ...sources
      .filter(isDevelopmentFile)
      .map((path) => `The ${platform} release bundle includes development code from ${path}.`),
  ];
}

function configProblems({ mobile, config }: Pick<PhoneRelease, "mobile" | "config">) {
  const app = basename(fileURLToPath(new URL("../", mobile)));
  const { preview, production } = readEasJson(mobile).build;
  const theme = new URL("src/ui/theme.css", mobile);
  return [
    ...(preview
      ? previewEnvProblems(app, preview.env ?? {})
      : [`apps/${app}/mobile/eas.json has no preview profile.`]),
    ...(production
      ? productionEnvProblems(app, production.env ?? {})
      : [`apps/${app}/mobile/eas.json has no production profile.`]),
    ...launchBackgroundProblems(
      `apps/${app}/mobile/app.config.ts`,
      config,
      backgroundColors(
        mobileTokens(readFileSync(theme, "utf8")),
        `apps/${app}/mobile/src/ui/theme.css`,
      ),
    ).map(({ path, message }) => `${path}: ${message}`),
  ];
}

/**
 * Files outside node_modules that app.config.ts may load. Expo's fingerprint hashes every such
 * file, so each must be one whose every change needs a new store build, such as a config plugin.
 */
const nativeConfigFiles = ["packages/auth/src/native-sign-in/expo-plugins.ts"];

export interface FingerprintSource {
  readonly type: string;
  readonly filePath?: string;
  readonly id?: string;
  readonly reasons?: readonly string[];
}

export function fingerprintProblems(
  sources: readonly FingerprintSource[],
  mobile: string,
  allowed: readonly string[] = nativeConfigFiles,
) {
  const config = `${mobile}/app.config.ts`;
  if (!sources.some(({ type, id }) => type === "contents" && id === "expoConfig"))
    return [
      `Expo's fingerprint has no app config, so ${config} failed to load and the fingerprint can't tell a native change from a JavaScript one. Run \`pnpm exec expo config\` in ${mobile} to see why.`,
    ];
  const loaded = sources
    .filter(({ type, reasons }) => type !== "package" && reasons?.includes("expoConfigPlugins"))
    .map(({ type, filePath, id }) =>
      type === "file" && filePath ? posix.join(mobile, filePath) : (id ?? "an unnamed module"),
    )
    .filter((path) => !allowed.includes(path));
  if (!loaded.length) return [];
  return [
    `${config} loads files that change with ordinary work:\n${loaded.map((path) => `  - ${path}`).join("\n")}\nExpo's fingerprint hashes every file app.config.ts loads, so a change to any of them counts as a native change, and an over-the-air update made after it reaches no store build. Keep app.config.ts to config plugins, so app code, contracts, wording and the version number can change without a new binary: write the value into app.config.ts with a test that ties it to its source (as ios.appStoreUrl), or import it from a JSON file, which the fingerprint doesn't hash (as app-version.json). Add a file to nativeConfigFiles in tooling/checks/phone-release.ts only if every change to it needs a new store build.`,
  ];
}

const podPath = /:path\s*=>\s*File\.join\(\s*__dir__\s*((?:,\s*'[^']*'\s*)*)\)/g;

export function podPaths(podsRb: string, target: string) {
  return [...podsRb.matchAll(/^\s*pod\s.*$/gm)].map(([line]) => {
    const [match] = [...line.matchAll(podPath)];
    if (!match) return null;
    const parts = [...(match[1] ?? "").matchAll(/'([^']*)'/g)].map(([, part]) => part ?? "");
    return posix.join(target, ...parts);
  });
}

function podsInsideTargets(files: readonly string[]) {
  const targets = new Set(
    files.flatMap((file) =>
      /^targets\/[^/]+\/expo-target\.config\.(json|js)$/.test(file) ? [posix.dirname(file)] : [],
    ),
  );
  return files
    .filter((file) => posix.basename(file) === "pods.rb" && targets.has(posix.dirname(file)))
    .map((file) => {
      const target = posix.basename(posix.dirname(file));
      return `${file} is inside the ${target} target's folder. @bacons/apple-targets syncs every file in that folder into the extension, so it would ship inside the app as a resource. Move it to targets/_pods/${target}/pods.rb: the Podfile loads every targets/**/pods.rb and names the target after its folder, so the pods stay linked. Count one more '..' in its File.join(__dir__, ...) paths.`;
    });
}

function targetFiles(mobile: URL) {
  return globSync("targets/**/*", { cwd: fileURLToPath(mobile) });
}

export function appleTargetSources(mobile: URL) {
  const root = fileURLToPath(mobile);
  const targets = globSync("targets/*/expo-target.config.@(json|js)", { cwd: root }).map((file) =>
    posix.dirname(file),
  );
  const pods = globSync("targets/**/pods.rb", { cwd: root }).flatMap((file) =>
    podPaths(readFileSync(join(root, file), "utf8"), posix.dirname(file)).map((path) => {
      if (path === null) return `${file} (a pod without :path => File.join(__dir__, ...))`;
      const absolute = join(root, path);
      return existsSync(absolute) ? relative(root, realpathSync(absolute)) : path;
    }),
  );
  return [...targets, ...pods];
}

export function unhashedNativeSources(
  sources: readonly FingerprintSource[],
  native: readonly string[],
  mobile: string,
) {
  const hashed = sources
    .filter(({ type, filePath }) => type === "dir" && filePath)
    .map(({ filePath }) => posix.normalize(filePath ?? ""));
  const missing = native.filter((path) => {
    const normalized = posix.normalize(path);
    return !hashed.some((dir) => normalized === dir || normalized.startsWith(`${dir}/`));
  });
  if (!missing.length) return [];
  return [
    `Expo's fingerprint doesn't hash this native code in ${mobile}:\n${missing.map((path) => `  - ${path}`).join("\n")}\nA change to it needs a new store build, but the runtime version wouldn't change, so an over-the-air update would reach builds without it. Add the folder to extraSources in ${mobile}/fingerprint.config.cjs, or link the pod from a package Expo autolinks.`,
  ];
}

function releaseEnv(mobile: URL) {
  const app = phoneApp(mobile);
  return {
    EXPO_PUBLIC_POSTHOG_KEY: "phc_bundle_contract_test",
    EXPO_PUBLIC_REVENUECAT_KEY: "test_bundle_contract",
    [`EXPO_PUBLIC_${app.toUpperCase()}_SERVER`]: `https://${app}.invalid`,
  };
}

function checkFingerprint(mobile: URL) {
  const root = fileURLToPath(new URL("../../../", mobile));
  // Updates ship to iOS only (tooling/release/ota.ts), and both platforms load the same config.
  const output = execFileSync(
    "pnpm",
    ["exec", "expo-updates", "runtimeversion:resolve", "--platform", "ios", "--debug"],
    {
      cwd: mobile,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, EXPO_NO_TELEMETRY: "1", ...releaseEnv(mobile) },
    },
  );
  const { fingerprintSources } = JSON.parse(output) as {
    fingerprintSources: FingerprintSource[] | null;
  };
  const app = relative(root, fileURLToPath(mobile)).replace(/\/+$/, "");
  return [
    ...fingerprintProblems(fingerprintSources ?? [], app),
    ...unhashedNativeSources(fingerprintSources ?? [], appleTargetSources(mobile), app),
  ];
}

function checkFeaturesLoadInNode(mobile: URL) {
  const features = new URL("features.ts", mobile).href;
  try {
    execFileSync(
      process.execPath,
      ["--input-type=module", "-e", `(await import(${JSON.stringify(features)})).features();`],
      { cwd: mobile, stdio: "pipe" },
    );
  } catch (error) {
    const output = (error as { stderr?: Buffer }).stderr?.toString().trim() ?? String(error);
    throw new Error(
      `features.ts must load in plain Node, because the verify skill's \`features\` command imports it there to list what the app defines. Import only modules Node can run (no .tsx or React Native code), such as @quintal/integrations/mobile/error-context instead of @quintal/integrations/mobile.\n${output}`,
    );
  }
}

function phoneApp(mobile: URL): PhoneApp {
  const app = basename(fileURLToPath(new URL("../", mobile)));
  if (!phoneApps.includes(app as PhoneApp))
    throw new Error(`${app} isn't in phoneApps in tooling/release/eas-profile.ts.`);
  return app as PhoneApp;
}

export function checkPhoneRelease(release: PhoneRelease) {
  checkFeaturesLoadInNode(release.mobile);
  const before = [
    ...configProblems(release),
    ...iosEntitlementProblems(phoneApp(release.mobile), release.mobile),
    ...iosUpdateProblems(
      phoneApp(release.mobile),
      iosReleaseBuild(phoneApp(release.mobile), release.mobile),
    ),
    ...checkFingerprint(release.mobile),
    ...podsInsideTargets(targetFiles(release.mobile)),
  ];
  if (before.length) throw new Error(before.join("\n"));
  const verify = new URL(".verify/", release.mobile);
  mkdirSync(verify, { recursive: true });
  const output = mkdtempSync(fileURLToPath(new URL("release-", verify)));
  try {
    execFileSync(
      "pnpm",
      [
        "exec",
        "expo",
        "export",
        ...platforms.flatMap(({ name }) => ["--platform", name]),
        "--source-maps",
        "--max-workers",
        "2",
        "--output-dir",
        output,
      ],
      {
        cwd: release.mobile,
        stdio: "inherit",
        env: {
          ...process.env,
          NODE_ENV: "production",
          EXPO_NO_DOTENV: "1",
          EXPO_NO_TELEMETRY: "1",
          EXPO_OFFLINE: "1",
          ...releaseEnv(release.mobile),
        },
      },
    );
    const problems = platforms.flatMap(({ name, label }) =>
      releaseProblems(
        bundledSources(output, name),
        [...inEveryRelease, ...release.includes],
        label,
      ),
    );
    if (problems.length) throw new Error(problems.join("\n"));
    console.log(
      `Verified that the iOS and Android release bundles include ${[...inEveryRelease, ...release.includes].join(", ")}, and no development file; that the preview and production profiles and launch colours are right; that the native fingerprint covers no app code, contracts, wording or version number; and that every iOS build profile declares the entitlements tooling/release/apple-app-ids.ts lists.`,
    );
  } finally {
    rmSync(output, { recursive: true, force: true });
  }
}
