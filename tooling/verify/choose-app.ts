function chooseApp<App>(
  surface: string,
  argv: readonly string[],
  apps: Readonly<Record<string, App>>,
) {
  const names = Object.keys(apps);
  const choices = `--app <${names.join("|")}>`;
  const args: string[] = [];
  let name: string | undefined;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]!;
    if (arg === "--app" || arg.startsWith("--app=")) {
      if (name !== undefined) throw new Error(`Pass --app once. Use ${choices}.`);
      name = arg === "--app" ? argv[(index += 1)] : arg.slice("--app=".length);
      if (!name || name.startsWith("-")) throw new Error(`Name the app after --app: ${choices}.`);
    } else {
      args.push(arg);
    }
  }
  if (name === undefined) throw new Error(`Choose the app to verify with ${choices}.`);
  if (!Object.hasOwn(apps, name)) {
    throw new Error(`No ${surface} for "${name}". Use ${choices}.`);
  }
  return { name, app: apps[name]!, args };
}

export async function runForApp<App>(
  surface: string,
  argv: readonly string[],
  apps: Readonly<Record<string, App>>,
  run: (app: App, args: string[], name: string) => Promise<number>,
) {
  try {
    const { name, app, args } = chooseApp(surface, argv, apps);
    return await run(app, args, name);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
