import Foundation

/// A page of the app that an App Intent asked to open, such as a medicine tapped in Spotlight.
/// iOS won't open the app's own URL scheme from an intent, so the intent, which runs inside the
/// app, leaves the path here and the module hands it to the app's router: right away, or once
/// JavaScript starts when the intent launched the app.
public enum RequestedPages {
  public static let requested = Notification.Name("QuintalAppleRequestedPage")

  private static let lock = NSLock()
  private static var waiting: String?

  /// Asks the app to open `path`, a route such as "/medicines/<id>". A newer request replaces one
  /// the app hasn't opened yet.
  public static func open(_ path: String) {
    lock.withLock { waiting = path }
    NotificationCenter.default.post(name: requested, object: nil)
  }

  /// The page waiting to open, which leaves the queue once taken.
  public static func take() -> String? {
    lock.withLock {
      defer { waiting = nil }
      return waiting
    }
  }
}
