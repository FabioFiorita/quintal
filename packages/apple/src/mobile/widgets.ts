export const widgetSnapshotFile = "widget-snapshot.json";
export const widgetProblemFile = "widget-problem.json";

export interface SavedSnapshot {
  readonly server: string | null;
  readonly snapshot: unknown;
}

export interface WidgetShelf {
  writeSnapshot(saved: SavedSnapshot | null): Promise<void>;
  reloadWidgets(): Promise<void>;
}
