import { watch, type FSWatcher } from "node:fs";
import { join } from "node:path";
import { git } from "../../git/git.ts";

export type HeadWatcher = ReturnType<typeof createHeadWatcher>;

export function createHeadWatcher(onMove: (topicId: string) => Promise<unknown>) {
  const watched = new Map<string, FSWatcher>();

  function stop(topicId: string) {
    watched.get(topicId)?.close();
    watched.delete(topicId);
  }

  return {
    async follow(topicId: string, worktreePath: string | null) {
      stop(topicId);
      if (worktreePath === null) return;
      try {
        const path = ["rev-parse", "--path-format=absolute", "--git-dir"];
        const gitDir = (await git(worktreePath, path)).trim();
        const watcher = watch(join(gitDir, "logs"), { persistent: false }, (_kind, file) => {
          if (file !== "HEAD") return;
          onMove(topicId).catch((error: unknown) => console.error("Couldn't read HEAD", error));
        });
        watcher.on("error", () => stop(topicId));
        stop(topicId);
        watched.set(topicId, watcher);
      } catch (error) {
        console.error(`Can't follow ${worktreePath}. Its head is read when somebody looks.`, error);
      }
    },
    close() {
      for (const topicId of watched.keys()) stop(topicId);
    },
  };
}
