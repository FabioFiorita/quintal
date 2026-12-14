import Foundation
import os

/// A page of the app that an App Intent asked to open, such as a medicine tapped in Spotlight.
/// iOS won't open the app's own URL scheme from an intent, so the intent, which runs inside the
/// app, leaves the path here and the module hands it to the app's router: right away, or once
/// JavaScript starts when the intent launched the app.
public enum RequestedPages {
  public static let requested = Notification.Name("QuintalAppleRequestedPage")

  private static let waiting = OSAllocatedUnfairLock<String?>(initialState: nil)

  /// Asks the app to open `path`, a route such as "/medicines/<id>". A newer request replaces one
  /// the app hasn't opened yet.
  public static func open(_ path: String) {
    waiting.withLock { $0 = path }
    NotificationCenter.default.post(name: requested, object: nil)
  }

  /// The page waiting to open, which leaves the queue once taken.
  public static func take() -> String? {
    waiting.withLock { path in
      defer { path = nil }
      return path
    }
  }
}
