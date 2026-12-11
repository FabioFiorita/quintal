import AppIntents
import QuintalAppleKit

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
    await NextMedicine.take(doses: [AlarmDose(id: doseId, version: version)])
    return .result()
  }
}
