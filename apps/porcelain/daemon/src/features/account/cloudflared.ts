import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { DaemonError } from "../../errors.ts";
import { run } from "../../run.ts";
import type { Link } from "./link-file.ts";

const command = "cloudflared";

export interface Tunnels {
  requireInstalled: () => Promise<void>;
  open: (link: Link, port: number, onExit: () => void) => { stop: () => void };
}

const kept = ["HOME", "PATH", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "SSL_CERT_FILE"];

export const cloudflared = (dataDir: string): Tunnels => ({
  async requireInstalled() {
    try {
      await run(command, ["--version"], { cwd: dataDir, timeout: 10_000 });
    } catch {
      throw new DaemonError("no_cloudflared");
    }
  },
  open({ host, tunnelToken }, port, onExit) {
    const config = join(dataDir, "cloudflared.yml");
    const ingress = [
      { hostname: host, service: `http://127.0.0.1:${port}` },
      { service: "http_status:404" },
    ];
    writeFileSync(config, JSON.stringify({ ingress }), { mode: 0o600 });
    const child = spawn(command, ["tunnel", "--no-autoupdate", "--config", config, "run"], {
      cwd: dataDir,
      env: {
        ...Object.fromEntries(kept.map((name) => [name, process.env[name]])),
        NODE_ENV: "production",
        TUNNEL_TOKEN: tunnelToken,
      },
      stdio: "ignore",
    });
    const kill = () => void child.kill();
    const ended = Promise.withResolvers<void>();
    child.once("error", () => ended.resolve());
    child.once("exit", () => ended.resolve());
    process.once("exit", kill);
    void ended.promise.then(() => {
      process.off("exit", kill);
      onExit();
    });
    return { stop: kill };
  },
});
