import AppIntents
import QuintalAppleKit
import WidgetKit

struct TakeDoseIntent: AppIntent {
  static let title: LocalizedStringResource = "widget.take"
  static let isDiscoverable = false

  @Parameter(title: "widget.dose")
  var doseId: String

  @Parameter(title: "widget.doseVersion")
  var version: Int

  init() {}

  init(doseId: String, version: Int) {
    self.doseId = doseId
    self.version = version
  }

  func perform() async throws -> some IntentResult {
    if let snapshot = NextMedicine.store.saved()?.snapshot, !snapshot.subscriptionRequired,
      let dose = snapshot.doses.first(where: { $0.id == doseId && $0.version == version }),
      dose.canTake(at: .now)
    {
      await NextMedicine.take(doses: [AlarmDose(id: doseId, version: version)], via: .widget)
    }
    // iOS reloads only the widget that was tapped, and another one may show the same dose.
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}
