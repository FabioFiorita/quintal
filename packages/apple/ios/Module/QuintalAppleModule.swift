import AlarmKit
import ExpoModulesCore
import WidgetKit

final class AppGroupUnavailableException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "The app can't open the App Group \(param), so its widgets can't read what to show. Check the application-groups entitlement in app.config.ts."
  }
}

public class QuintalAppleModule: Module {
  public func definition() -> ModuleDefinition {
    Name("QuintalApple")

    AsyncFunction("writeAppGroupFile") { (appGroup: String, name: String, contents: String?) in
      guard
        let folder = FileManager.default.containerURL(
          forSecurityApplicationGroupIdentifier: appGroup)
      else {
        throw AppGroupUnavailableException(appGroup)
      }
      let file = folder.appendingPathComponent(name)
      if let contents {
        try Data(contents.utf8).write(to: file, options: .atomic)
      } else if FileManager.default.fileExists(atPath: file.path) {
        try FileManager.default.removeItem(at: file)
      }
    }

    Function("reloadAllTimelines") {
      WidgetCenter.shared.reloadAllTimelines()
    }

    AsyncFunction("cancelAllAlarms") { () -> Int in
      guard #available(iOS 26.0, *),
        AlarmManager.shared.authorizationState == .authorized
      else { return 0 }
      let alarms = try AlarmManager.shared.alarms
      for alarm in alarms {
        try AlarmManager.shared.cancel(id: alarm.id)
      }
      return alarms.count
    }
  }
}
