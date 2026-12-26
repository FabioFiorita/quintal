import { aiChoices } from "@quintal/ai/client";
import { firstRunOnDevice } from "@tastik/client";
import type { LocalTastikClient } from "@tastik/client/local";
import { forgetFirstRun, webStartingPoints } from "@tastik/client/starting-points";

function pageOf(path: string) {
  if (path.startsWith("/account/")) return path.replace("/account/", "/account?section=");
  if (path === "/new-list" || path === "/search") return "/";
  return /^\/lists\/[^/]+/.exec(path)?.[0] ?? path;
}

export { sampleLists } from "@tastik/client/starting-points";

export async function openStartingPoint(client: LocalTastikClient, name: string) {
  const point = webStartingPoints[name];
  if (!point) throw new Error(`No starting point is called ${name}.`);
  const firstRun = firstRunOnDevice(localStorage);
  await forgetFirstRun(firstRun);
  const ai = aiChoices(localStorage)((await client.session())?.account.id);
  await ai.allow();
  const path =
    (await point.open?.({ client, firstRun, ai, signOut: () => client.signOut() })) ?? "/";
  history.replaceState(null, "", `/app${pageOf(path)}`);
}
