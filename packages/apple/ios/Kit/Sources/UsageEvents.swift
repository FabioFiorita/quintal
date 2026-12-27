import Foundation
import os

/// Anonymous statistics about what is done outside the app: in a widget, an alarm or Siri. They
/// wait in the App Group until the app opens and records them with its own, which keeps only the
/// values each event declares. Never pass a name, an id or anything a person typed.
///
/// They are in a file because UserDefaults shared with a widget needs its own declared reason in
/// the app's and the widget's privacy manifests.
public enum UsageEvents {
  static let most = 100
  private static let changing = OSAllocatedUnfairLock()

  public static func add(_ event: String, _ properties: [String: String], appGroup: String) {
    changing.withLock {
      let file = file(in: appGroup)
      if let data = adding(event, properties, to: file.read()) { file.write(data) }
    }
  }

  /// The waiting events as JSON, which leave the file once taken.
  public static func take(appGroup: String) -> String? {
    changing.withLock {
      let file = file(in: appGroup)
      guard let data = file.read() else { return nil }
      file.remove()
      return String(data: data, encoding: .utf8)
    }
  }

  /// Once full, the oldest make room, so a widget used for weeks without opening the app stays small.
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
