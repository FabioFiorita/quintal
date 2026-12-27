import AlarmKit
import AppIntents
import Foundation
import QuintalAppleKit
import WidgetKit

struct TakeAlarmDosesIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "widget.take"
  static let isDiscoverable = false
  static let supportedModes: IntentModes = [.background, .foreground(.dynamic)]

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
    let group = AlarmDose.decode(doses)
    if AlarmDose.needsReview(group, at: .now) {
      // The alarm intent can report background even when the app is already on screen.
      // Queue Today first so a cancelled foreground request can't swallow the route.
      RequestedPages.open("/(tabs)/(today)")
      if systemContext.currentMode == .background && systemContext.currentMode.canContinueInForeground {
        try await continueInForeground()
      }
      return .result()
    }
    await NextMedicine.take(doses: group.map { AlarmDose(id: $0.id, version: $0.version) }, via: .alarm)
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
