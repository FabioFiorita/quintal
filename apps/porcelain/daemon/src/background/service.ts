import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface Runner {
  start(): Promise<void>;
  stop(): Promise<void>;
  isRunning(): Promise<boolean>;
}

export interface ServiceDefinition {
  readonly name: string;
  readonly program: readonly string[];
  readonly environment: Readonly<Record<string, string>>;
  readonly log: string;
}

const xml = (text: string) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export function launchAgent({ name, program, environment, log }: ServiceDefinition) {
  const text = (value: string) => `<string>${xml(value)}</string>`;
  const variables = Object.entries(environment).map(
    ([key, value]) => `      <key>${xml(key)}</key>\n      ${text(value)}`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>Label</key>
    ${text(name)}
    <key>AssociatedBundleIdentifiers</key>
    <string>com.fabiofiorita.porcelain.v2</string>
    <key>ProgramArguments</key>
    <array>
      ${program.map(text).join("\n      ")}
    </array>
    <key>EnvironmentVariables</key>
    <dict>
${variables.join("\n")}
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <dict>
      <key>SuccessfulExit</key>
      <false/>
    </dict>
    <key>StandardOutPath</key>
    ${text(log)}
    <key>StandardErrorPath</key>
    ${text(log)}
  </dict>
</plist>
`;
}

function onOneLine(value: string) {
  if (/[\0\r\n]/.test(value)) throw new Error(`Line break in ${JSON.stringify(value)}`);
  return value.replaceAll("%", "%%");
}

const quoted = (value: string) => `"${onOneLine(value).replace(/["\\]/g, "\\$&")}"`;
const argument = (value: string) => quoted(value).replaceAll("$", "$$$$");

export function systemdUnit({ program, environment, log }: ServiceDefinition) {
  const variables = Object.entries(environment).map(
    ([key, value]) => `Environment=${quoted(`${key}=${value}`)}`,
  );
  const output = `append:${onOneLine(log)}`;
  return `[Unit]
Description=Porcelain 2 daemon

[Service]
ExecStart=${program.map(argument).join(" ")}
${variables.join("\n")}
Restart=on-failure
RestartSec=5
StandardOutput=${output}
StandardError=${output}

[Install]
WantedBy=default.target
`;
}

export type RunCommand = (command: string, args: readonly string[]) => Promise<unknown>;

interface Manager {
  readonly file: string;
  readonly written: (definition: ServiceDefinition) => string;
  readonly load: () => Promise<unknown>;
  readonly unload: () => Promise<unknown>;
  readonly isLoaded: () => Promise<unknown>;
}

const succeeds = (work: Promise<unknown>) =>
  work.then(
    () => true,
    () => false,
  );

const mostLooks = 100;

function launchd(home: string, name: string, uid: number, run: RunCommand): Manager {
  const file = join(home, "Library/LaunchAgents", `${name}.plist`);
  const service = `gui/${uid}/${name}`;
  const isLoaded = () => run("launchctl", ["print", service]);
  return {
    file,
    written: launchAgent,
    isLoaded,
    async load() {
      await run("launchctl", ["enable", service]);
      await run("launchctl", ["bootstrap", `gui/${uid}`, file]);
    },
    async unload() {
      if (!(await succeeds(isLoaded()))) return;
      await succeeds(run("launchctl", ["bootout", service]));
      for (let looks = 0; await succeeds(isLoaded()); looks++) {
        if (looks === mostLooks) throw new Error(`launchd still runs ${name}.`);
        await run("sleep", ["0.1"]);
      }
    },
  };
}

function systemd(home: string, name: string, run: RunCommand): Manager {
  const unit = `${name}.service`;
  const systemctl = (...args: string[]) => run("systemctl", ["--user", ...args]);
  return {
    file: join(home, ".config/systemd/user", unit),
    written: systemdUnit,
    isLoaded: () => systemctl("is-active", "--quiet", unit),
    async load() {
      await systemctl("daemon-reload");
      await systemctl("enable", "--now", unit);
    },
    unload: () => systemctl("disable", "--now", unit),
  };
}

export function backgroundService({
  platform,
  home,
  uid,
  name,
  run,
  define,
  listening,
}: {
  platform: NodeJS.Platform;
  home: string;
  uid: number;
  name: string;
  run: RunCommand;
  define: () => Promise<Omit<ServiceDefinition, "name">>;
  listening: (begin: () => Promise<unknown>) => Promise<void>;
}): Runner {
  const { file, written, load, unload, isLoaded } =
    platform === "darwin" ? launchd(home, name, uid, run) : systemd(home, name, run);
  const definition = async () => written({ ...(await define()), name });
  return {
    async start() {
      const wanted = await definition();
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, wanted, { mode: 0o600 });
      await listening(load);
    },
    async stop() {
      if (!existsSync(file)) return;
      await unload();
      rmSync(file);
    },
    async isRunning() {
      if (!existsSync(file) || readFileSync(file, "utf8") !== (await definition())) return false;
      return succeeds(isLoaded());
    },
  };
}
