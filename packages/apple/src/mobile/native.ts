import { requireNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";
import { sharedSessionStore } from "./session.ts";
import { widgetProblemFile, widgetSnapshotFile, type WidgetShelf } from "./widgets.ts";

interface QuintalAppleModule {
  writeAppGroupFile(appGroup: string, name: string, contents: string | null): Promise<void>;
  reloadAllTimelines(): void;
  cancelAllAlarms(): Promise<number>;
}

const native = () => requireNativeModule<QuintalAppleModule>("QuintalApple");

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
      await native().writeAppGroupFile(
        appGroup,
        widgetSnapshotFile,
        saved === null ? null : JSON.stringify(saved),
      );
      await native().writeAppGroupFile(appGroup, widgetProblemFile, null);
    },
    async reloadWidgets() {
      native().reloadAllTimelines();
    },
  };
}

export function cancelAllAlarms() {
  return native().cancelAllAlarms();
}
