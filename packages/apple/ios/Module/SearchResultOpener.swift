import ExpoModulesCore
import QuintalAppleKit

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
