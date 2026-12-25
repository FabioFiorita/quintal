import { fileURLToPath, URL } from "node:url";
import { experimental_readRawConfig, unstable_readConfig } from "wrangler";

type Route = string | { pattern: string; custom_domain?: boolean };

function matches(pattern: string, value: string) {
  const parts = pattern.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`^${parts.join(".*")}$`).test(value);
}

function routeTakes(route: Route, host: string, path: string) {
  if (typeof route !== "string" && route.custom_domain) return route.pattern === host;
  const pattern = typeof route === "string" ? route : route.pattern;
  return matches(pattern.includes("/") ? pattern : `${pattern}/*`, `${host}${path}`);
}

function workerRunsFirst(runWorkerFirst: boolean | string[] | undefined, path: string) {
  if (typeof runWorkerFirst !== "object") return runWorkerFirst === true;
  const excluded = runWorkerFirst.filter((rule) => rule.startsWith("!"));
  const included = runWorkerFirst.filter((rule) => !rule.startsWith("!"));
  return (
    included.some((rule) => matches(rule, path)) &&
    !excluded.some((rule) => matches(rule.slice(1), path))
  );
}

function hostOf(route: Route) {
  const pattern = typeof route === "string" ? route : route.pattern;
  return pattern.split("/")[0] ?? pattern;
}

export function workerEnvironments(fileInServer: string) {
  const config = fileURLToPath(new URL("./wrangler.jsonc", fileInServer));
  const { rawConfig } = experimental_readRawConfig({ config });
  return Object.keys(rawConfig.env ?? {}).map((env) => {
    const worker = unstable_readConfig({ config, env });
    const routes: Route[] = worker.routes ?? [];
    return {
      env,
      vars: worker.vars,
      crons: worker.triggers.crons ?? [],
      hosts: [...new Set(routes.map(hostOf))],
      answers(host: string, path: string) {
        if (!routes.some((route) => routeTakes(route, host, path))) return false;
        return worker.assets === undefined || workerRunsFirst(worker.assets.run_worker_first, path);
      },
    };
  });
}
