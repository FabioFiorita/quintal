import { aiChoices } from "@quintal/ai/client";
import { firstRunOnDevice } from "@tastik/client";
import type { TastikSandbox } from "@tastik/client/sandbox";
import { forgetFirstRun, webStartingPoints } from "@tastik/client/starting-points";

function pageOf(path: string) {
  if (path.startsWith("/account/")) return path.replace("/account/", "/account?section=");
  if (path === "/new-list" || path === "/search") return "/";
  return /^\/lists\/[^/]+/.exec(path)?.[0] ?? path;
}

export async function openStartingPoint(client: TastikSandbox, name: string) {
  const point = webStartingPoints[name];
  if (!point) throw new Error(`No starting point is called ${name}.`);
  const firstRun = firstRunOnDevice(localStorage);
  await forgetFirstRun(firstRun);
  const ai = aiChoices(localStorage)((await client.session())?.account.id);
  await ai.allow();
  const path =
    (await point.open?.({ client, firstRun, ai, signOut: () => client.signOut() })) ?? "/";
  history.replaceState(null, "", `${import.meta.env.BASE_URL}${pageOf(path).slice(1)}`);
}
