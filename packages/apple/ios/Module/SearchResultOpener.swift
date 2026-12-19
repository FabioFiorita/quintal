import ExpoModulesCore
import QuintalAppleKit

/// Opens the page of a result tapped in iPhone search, with the app closed or already open.
public class SearchResultOpener: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    guard #available(iOS 18, *), let page = Spotlight.page(from: userActivity) else { return false }
    RequestedPages.open(page)
    return true
  }
}
