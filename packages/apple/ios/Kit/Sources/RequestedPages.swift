import Foundation
import os

public enum RequestedPages {
  public static let requested = Notification.Name("QuintalAppleRequestedPage")

  private static let waiting = OSAllocatedUnfairLock<String?>(initialState: nil)

  public static func open(_ path: String) {
    waiting.withLock { $0 = path }
    NotificationCenter.default.post(name: requested, object: nil)
  }

  public static func take() -> String? {
    waiting.withLock { path in
      defer { path = nil }
      return path
    }
  }
}
