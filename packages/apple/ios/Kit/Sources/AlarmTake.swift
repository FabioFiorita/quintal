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
  public let reviewAt: Date?

  public init(id: String, version: Int) {
    self.id = id
    self.version = version
    self.reviewAt = nil
  }

  public static func needsReview(_ doses: [AlarmDose], at date: Date) -> Bool {
    doses.contains { dose in dose.reviewAt.map { date >= $0 } ?? false }
  }

  public static func decode(_ doses: String) -> [AlarmDose] {
    (try? ServerJSON.decoder.decode([AlarmDose].self, from: Data(doses.utf8))) ?? []
  }
}
