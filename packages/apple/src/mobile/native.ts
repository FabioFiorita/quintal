import { focusManager } from "@tanstack/react-query";
import { requireNativeModule } from "expo";
import * as SecureStore from "expo-secure-store";
import { Linking, Platform } from "react-native";
import type { AlarmAccess, AlarmClock } from "./alarms.ts";
import { keepWidgetsCurrent, type WidgetSource } from "./keep-current.ts";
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

export function keepAppleWidgetsCurrent(
  source: WidgetSource,
  { appGroup, shortcuts }: { appGroup: string; shortcuts?: string },
) {
  if (Platform.OS !== "ios") return;
  keepWidgetsCurrent({
    ...source,
    shelf: createAppleWidgetShelf(appGroup, { shortcuts }),
    appReturns: (onReturn) =>
      focusManager.subscribe((focused) => {
        if (focused) onReturn();
      }),
  });
}

export function openRequestedPages(linkTo: (path: string) => string): () => void {
  if (Platform.OS !== "ios") return () => {};
  return followRequestedPages((path) => void Linking.openURL(linkTo(path)));
}

function followRequestedPages(open: (path: string) => void): () => void {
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
