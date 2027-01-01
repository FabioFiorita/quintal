import Foundation

public struct WidgetStore<Snapshot: Codable & Sendable>: Sendable {
  public let appGroup: String
  private let sessionKey: String
  private let path: String

  public init(appGroup: String, sessionKey: String, path: String) {
    self.appGroup = appGroup
    self.sessionKey = sessionKey
    self.path = path
  }

  public func saved() -> SavedSnapshot<Snapshot>? {
    SnapshotShelf.read(Snapshot.self, appGroup: appGroup)
  }

  public func client(for saved: SavedSnapshot<Snapshot>) -> ActionClient? {
    ActionClient(server: saved.server, sessionKey: sessionKey, appGroup: appGroup)
  }

  public func isFresh(at now: Date) -> Bool {
    guard let writtenAt = SnapshotShelf.modifiedAt(appGroup: appGroup) else { return false }
    return now.timeIntervalSince(writtenAt) < 15 * 60
  }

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
