import { requireNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";
import type { AlarmAccess, AlarmClock } from "./alarms.ts";
import { sharedSessionStore } from "./session.ts";
import { widgetProblemFile, widgetSnapshotFile, type WidgetShelf } from "./widgets.ts";

interface QuintalAppleModule {
  writeAppGroupFile(appGroup: string, name: string, contents: string | null): Promise<void>;
  reloadAllTimelines(): void;
  updateAppShortcuts(shortcuts: string): void;
  hasScheduledAlarms(): Promise<boolean>;
  cancelAllAlarms(): Promise<number>;
  alarmAccess(): Promise<AlarmAccess>;
  requestAlarmAccess(): Promise<AlarmAccess>;
  replaceAlarms(json: string, tint: string, takeIntents: string): Promise<string[]>;
  cancelAlarms(ids: string[]): Promise<void>;
  takeRequestedPage(): string | null;
  addListener(event: "onPageRequested", listener: () => void): { remove(): void };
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

export function createAppleWidgetShelf(
  appGroup: string,
  { shortcuts }: { shortcuts?: string } = {},
): WidgetShelf {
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
      if (shortcuts !== undefined) native().updateAppShortcuts(shortcuts);
    },
  };
}

export function followRequestedPages(open: (path: string) => void): () => void {
  const module = native();
  const openWaiting = () => {
    const path = module.takeRequestedPage();
    if (path !== null) open(path);
  };
  const subscription = module.addListener("onPageRequested", openWaiting);
  openWaiting();
  return () => subscription.remove();
}

export function hasScheduledAlarms() {
  return native().hasScheduledAlarms();
}

export function cancelAllAlarms() {
  return native().cancelAllAlarms();
}

export function createAppleAlarmClock({
  tint,
  takeIntents,
}: {
  tint: string;
  takeIntents: string;
}): AlarmClock {
  return {
    access: () => native().alarmAccess(),
    requestAccess: () => native().requestAlarmAccess(),
    replace: (alarms) =>
      native().replaceAlarms(
        JSON.stringify(
          alarms.map(({ take, ...alarm }) => ({
            ...alarm,
            take: take && { label: take.label, doses: JSON.stringify(take.doses) },
          })),
        ),
        tint,
        takeIntents,
      ),
    cancel: (ids) => native().cancelAlarms([...ids]),
  };
}
