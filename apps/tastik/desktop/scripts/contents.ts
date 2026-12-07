import { access, open } from "node:fs/promises";

interface AsarEntry {
  readonly files?: Record<string, AsarEntry>;
}

export async function asarEntries(asar: string) {
  const file = await open(asar);
  try {
    const prefix = Buffer.alloc(16);
    await file.read(prefix, 0, prefix.length, 0);
    const header = Buffer.alloc(prefix.readUInt32LE(12));
    await file.read(header, 0, header.length, 16);
    return Object.keys((JSON.parse(header.toString("utf8")) as AsarEntry).files ?? {});
  } finally {
    await file.close();
  }
}

export const noRuntimeDependencies =
  "The desktop app runs only its own files: Vite builds the web app into renderer/ and bundles the main process, with the packages it imports, into main.mjs. electron-builder packs every package in @tastik/desktop's dependencies, with its whole tree, into each download. Keep the packages the build reads in devDependencies.";

export async function appContentsProblem(asar: string) {
  const carried = [
    ...((await asarEntries(asar)).includes("node_modules") ? ["node_modules"] : []),
    ...((await exists(`${asar}.unpacked`)) ? ["an app.asar.unpacked folder"] : []),
  ];
  if (carried.length === 0) return undefined;
  return `${asar} carries ${carried.join(" and ")}. ${noRuntimeDependencies}`;
}

function exists(path: string) {
  return access(path).then(
    () => true,
    () => false,
  );
}
