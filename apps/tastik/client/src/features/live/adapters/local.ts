import { accessibleList } from "@tastik/server/domain";
import type { TastikClient } from "../../../client.ts";
import type { LocalSession } from "../../lists/adapters/local.ts";
import type { ListWatcher } from "../../lists/adapters/local-world.ts";

export function localLive({ world, answer }: LocalSession): Pick<TastikClient, "watchList"> {
  return {
    watchList(listId, watch) {
      let stopped = false;
      let watcher: ListWatcher | undefined;
      const open = answer("watchList", async (context) => {
        await accessibleList(context, listId);
        return context.accountId;
      });
      void open.then(
        (accountId) => {
          if (stopped) return;
          watcher = { listId, accountId, watch };
          world.watchers.add(watcher);
          watch.changed();
        },
        () => {
          if (!stopped) watch.ended();
        },
      );
      return () => {
        stopped = true;
        if (watcher) world.watchers.delete(watcher);
      };
    },
  };
}
