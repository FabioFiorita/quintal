import { execFile } from "node:child_process";
import { promisify } from "node:util";

interface Node {
  readonly role?: string;
  readonly name?: string;
  readonly ref_id?: string;
  readonly children?: readonly Node[];
}

/** The name macOS gives a development build, never the installed app's. */
const app = "Electron";

async function agentDesktop(...args: string[]) {
  if (process.platform !== "darwin") throw new Error("Only a Mac has the menu bar.");
  const answer = await promisify(execFile)("agent-desktop", args, { maxBuffer: 2 ** 24 }).then(
    ({ stdout }) => stdout,
    (error: { code?: unknown; stdout?: string }) => {
      if (error.code === "ENOENT") throw new Error("Run npm install -g agent-desktop first.");
      if (error.stdout) return error.stdout;
      throw error;
    },
  );
  const { ok, data, error } = JSON.parse(answer) as {
    ok: boolean;
    data: { tree?: Node };
    error?: { message: string };
  };
  if (!ok) throw new Error(`agent-desktop: ${error?.message}`);
  return data;
}

const itemsUnder = (node: Node): Node[] =>
  (node.children ?? []).flatMap((child) => [
    ...(child.role === "menuitem" && child.name ? [child] : []),
    ...itemsUnder(child),
  ]);

/** The app's own menus. Apple's, beside them, has the person's recent files and Shut Down. */
export const menusIn = (bar: Node) =>
  (bar.children ?? []).slice(1).map((menu) => ({ name: menu.name ?? "", items: itemsUnder(menu) }));

async function menus() {
  const { tree } = await agentDesktop("snapshot", "-i", "--surface", "menubar", "--app", app);
  return menusIn(tree ?? {});
}

export async function readMenu() {
  return Object.fromEntries(
    (await menus()).map(({ name, items }) => [name, items.map((item) => item.name)]),
  );
}

export async function chooseFromMenu(name: string) {
  const [item, ...others] = (await menus()).flatMap(({ items }) =>
    items.filter((each) => each.name === name),
  );
  if (!item?.ref_id || others.length > 0)
    throw new Error(`The menus have ${item ? others.length + 1 : 0} items named "${name}".`);
  await agentDesktop("click", item.ref_id);
  return `Chose ${name}. Check that it did something.`;
}
