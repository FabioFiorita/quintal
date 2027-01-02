import type { Project } from "@porcelain/contracts";
import type { DaemonContext } from "../context.ts";
import { findPatterns, lastCommit, listingFailed } from "../features/patterns/patterns.ts";
import { createScheduler } from "../scheduler.ts";

const month = 30 * 24 * 60 * 60_000;

async function isOld(context: DaemonContext, projectId: string) {
  const places = context.store.places(projectId);
  if (!places) return true;
  const age = Date.parse(context.now()) - Date.parse(places.foundAt);
  return age > month && places.headSha !== (await lastCommit(context, projectId)).commit;
}

export async function findPlacesIfWanted(context: DaemonContext, project: Project) {
  const { id, findsPlacesIn: language, checker } = project;
  if (!language || !checker || listingFailed(context, id)) return;
  if (await isOld(context, id)) findPatterns(context, id, { language });
}

const between = 60 * 60_000;

export function keepFindingPlaces(context: DaemonContext) {
  const scheduler = createScheduler();
  scheduler.every(between, async () => {
    if (!context.account.current()) return;
    for (const project of context.store.projects()) {
      await findPlacesIfWanted(context, project).catch((error: unknown) =>
        console.error("The places to look weren't listed", error),
      );
    }
  });
  return () => scheduler.stop();
}
