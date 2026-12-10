import AlarmKit
import AppIntents
import Foundation
import QuintalAppleKit
import WidgetKit

struct TakeAlarmDosesIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "widget.take"
  static let isDiscoverable = false
  static let supportedModes: IntentModes = .background

  @Parameter(title: "widget.alarm")
  var alarm: String

  @Parameter(title: "widget.dose")
  var doses: String

  init() {}

  init(alarm: String, doses: String) {
    self.alarm = alarm
    self.doses = doses
  }

  func perform() async throws -> some IntentResult {
    if let id = UUID(uuidString: alarm) {
      try? AlarmManager.shared.stop(id: id)
    }
    await NextMedicine.take(doses: AlarmDose.decode(doses))
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}

@objc(CapshugAlarmTake)
final class CapshugAlarmTake: NSObject, AlarmTakeIntents {
  static func take(alarm: String, doses: String) -> any LiveActivityIntent {
    TakeAlarmDosesIntent(alarm: alarm, doses: doses)
  }
}
