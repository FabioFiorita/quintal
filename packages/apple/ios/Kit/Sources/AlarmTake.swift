import Foundation

#if os(iOS)
import AppIntents

public protocol AlarmTakeIntents: NSObject {
  static func take(alarm: String, doses: String) -> any LiveActivityIntent
}
#endif

public struct AlarmDose: Codable, Hashable, Sendable {
  public let id: String
  public let version: Int

  public init(id: String, version: Int) {
    self.id = id
    self.version = version
  }

  public static func decode(_ doses: String) -> [AlarmDose] {
    (try? JSONDecoder().decode([AlarmDose].self, from: Data(doses.utf8))) ?? []
  }
}
