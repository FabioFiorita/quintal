import Foundation

public struct AppGroupFile: Sendable {
  public let name: String
  public let appGroup: String

  public init(_ name: String, appGroup: String) {
    self.name = name
    self.appGroup = appGroup
  }

  public var url: URL? {
    FileManager.default
      .containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
      .appendingPathComponent(name)
  }

  public func read() -> Data? {
    guard let url else { return nil }
    return try? Data(contentsOf: url)
  }

  public func write(_ data: Data) {
    guard let url else { return }
    try? data.write(to: url, options: .atomic)
  }

  public func remove() {
    guard let url else { return }
    try? FileManager.default.removeItem(at: url)
  }

  public var modifiedAt: Date? {
    guard let path = url?.path else { return nil }
    return (try? FileManager.default.attributesOfItem(atPath: path))?[.modificationDate] as? Date
  }
}
