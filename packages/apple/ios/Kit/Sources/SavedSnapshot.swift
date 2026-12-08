import Foundation

public let widgetSnapshotFile = "widget-snapshot.json"
public let widgetProblemFile = "widget-problem.json"

public struct SavedSnapshot<Snapshot: Decodable & Sendable>: Decodable, Sendable {
  public let server: URL?
  public let snapshot: Snapshot
}

public enum SnapshotShelf {
  public static func read<Snapshot: Decodable & Sendable>(
    _ type: Snapshot.Type, appGroup: String
  ) -> SavedSnapshot<Snapshot>? {
    guard let data = AppGroupFile(widgetSnapshotFile, appGroup: appGroup).read() else { return nil }
    return try? ServerJSON.decoder.decode(SavedSnapshot<Snapshot>.self, from: data)
  }

  public static func modifiedAt(appGroup: String) -> Date? {
    AppGroupFile(widgetSnapshotFile, appGroup: appGroup).modifiedAt
  }

  public static func remove(appGroup: String) {
    AppGroupFile(widgetSnapshotFile, appGroup: appGroup).remove()
  }

  public static func write(snapshot: Data, server: URL, appGroup: String) {
    guard let decoded = try? JSONSerialization.jsonObject(with: snapshot),
      let data = try? JSONSerialization.data(
        withJSONObject: ["server": server.absoluteString, "snapshot": decoded])
    else { return }
    AppGroupFile(widgetSnapshotFile, appGroup: appGroup).write(data)
  }
}
