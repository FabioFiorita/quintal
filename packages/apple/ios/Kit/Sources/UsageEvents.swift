import Foundation
import os

public enum UsageEvents {
  static let most = 100
  private static let changing = OSAllocatedUnfairLock()

  public static func add(_ event: String, _ properties: [String: String], appGroup: String) {
    changing.withLock {
      let file = file(in: appGroup)
      if let data = adding(event, properties, to: file.read()) { file.write(data) }
    }
  }

  public static func take(appGroup: String) -> String? {
    changing.withLock {
      let file = file(in: appGroup)
      guard let data = file.read() else { return nil }
      file.remove()
      return String(data: data, encoding: .utf8)
    }
  }

  static func adding(_ event: String, _ properties: [String: String], to saved: Data?) -> Data? {
    let waiting = saved.flatMap { try? JSONDecoder().decode([UsageEvent].self, from: $0) } ?? []
    let events = waiting + [UsageEvent(event: event, properties: properties)]
    return try? JSONEncoder().encode(Array(events.suffix(most)))
  }

  private static func file(in appGroup: String) -> AppGroupFile {
    AppGroupFile("usage-events.json", appGroup: appGroup)
  }
}

struct UsageEvent: Codable, Equatable {
  let event: String
  let properties: [String: String]
}
