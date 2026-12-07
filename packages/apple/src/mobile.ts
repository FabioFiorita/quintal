import { requireNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { sharedSessionStore } from "./session.ts";
import { widgetSnapshotFile, type WidgetShelf } from "./widgets.ts";

interface QuintalAppleModule {
  reloadAllTimelines(): void;
}

export function appleSharedSession({
  key,
  appGroup,
  appId,
}: {
  key: string;
  appGroup: string;
  appId: string;
}) {
  return sharedSessionStore({
    key,
    appGroup,
    ownGroup: appId,
    keychain: SecureStore,
    afterFirstUnlock: SecureStore.AFTER_FIRST_UNLOCK,
  });
}

export function createAppleWidgetShelf(appGroup: string): WidgetShelf {
  return {
    async writeSnapshot(saved) {
      const container = Paths.appleSharedContainers[appGroup];
      if (!container) {
        throw new Error(
          `The app can't open the App Group ${appGroup}, so its widgets can't read what to show. Check the application-groups entitlement in app.config.ts.`,
        );
      }
      const file = new File(container, widgetSnapshotFile);
      if (saved === null) {
        if (file.exists) file.delete();
        return;
      }
      file.create({ overwrite: true });
      await file.write(JSON.stringify(saved));
    },
    async reloadWidgets() {
      requireNativeModule<QuintalAppleModule>("QuintalApple").reloadAllTimelines();
    },
  };
}
