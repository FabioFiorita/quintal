import Foundation

/// What an app's widgets, Siri and Spotlight show: the snapshot the app or the last refresh saved
/// in the App Group, and how to read it again from the server with the app's own sign-in.
public struct WidgetStore<Snapshot: Codable & Sendable>: Sendable {
  public let appGroup: String
  private let sessionKey: String
  private let path: String

  /// `path` is the server's address for the snapshot, such as "api/widgets/snapshot".
  public init(appGroup: String, sessionKey: String, path: String) {
    self.appGroup = appGroup
    self.sessionKey = sessionKey
    self.path = path
  }

  /// Nothing when nobody is signed in.
  public func saved() -> SavedSnapshot<Snapshot>? {
    SnapshotShelf.read(Snapshot.self, appGroup: appGroup)
  }

  public func client(for saved: SavedSnapshot<Snapshot>) -> ActionClient? {
    ActionClient(server: saved.server, sessionKey: sessionKey, appGroup: appGroup)
  }

  /// Whether the saved snapshot is recent enough to show without asking the server.
  public func isFresh(at now: Date) -> Bool {
    guard let writtenAt = SnapshotShelf.modifiedAt(appGroup: appGroup) else { return false }
    return now.timeIntervalSince(writtenAt) < 15 * 60
  }

  /// Reads the snapshot again. True when what is saved is now what the server says, which
  /// includes nothing at all once the session has ended.
  @discardableResult
  public func refresh(with client: ActionClient) async -> Bool {
    switch await client.send("GET", path) {
    case let .done(data):
      guard (try? ServerJSON.decoder.decode(Snapshot.self, from: data)) != nil else { return false }
      SnapshotShelf.write(snapshot: data, server: client.server, appGroup: appGroup)
      return true
    case .refused(status: 401, code: _):
      signOut()
      return true
    default:
      return false
    }
  }

  public func write(_ snapshot: Snapshot, server: URL) {
    guard let data = try? ServerJSON.encoder.encode(snapshot) else { return }
    SnapshotShelf.write(snapshot: data, server: server, appGroup: appGroup)
  }

  public func signOut() {
    SnapshotShelf.remove(appGroup: appGroup)
    AppGroupFile(widgetProblemFile, appGroup: appGroup).remove()
  }
}
