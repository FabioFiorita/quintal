import ExpoModulesCore
import QuintalAppleKit
import WidgetKit

final class AppGroupUnavailableException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "The app can't open the App Group \(param), so its widgets can't read what to show. Check the application-groups entitlement in app.config.ts."
  }
}

final class AppShortcutsMissingException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "The app has no class named \(param) that adopts AppShortcutsRefresh, so Siri can't learn new parameter values. Check the @objc name in the app's targets."
  }
}

public class QuintalAppleModule: Module {
  private var pageRequests: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("QuintalApple")

    Events("onPageRequested")

    OnStartObserving("onPageRequested") {
      self.pageRequests = NotificationCenter.default.addObserver(
        forName: RequestedPages.requested, object: nil, queue: nil
      ) { [weak self] _ in
        self?.sendEvent("onPageRequested")
      }
    }

    OnStopObserving("onPageRequested") {
      if let pageRequests = self.pageRequests {
        NotificationCenter.default.removeObserver(pageRequests)
      }
      self.pageRequests = nil
    }

    Function("takeRequestedPage") { () -> String? in
      RequestedPages.take()
    }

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

    Function("updateAppShortcuts") { (shortcuts: String) in
      guard let refresh = NSClassFromString(shortcuts) as? AppShortcutsRefresh.Type else {
        throw AppShortcutsMissingException(shortcuts)
      }
      refresh.refresh()
    }

    AsyncFunction("alarmAccess") { () -> String in
      guard #available(iOS 26.1, *) else { return "unsupported" }
      return PhoneAlarms.access
    }

    AsyncFunction("requestAlarmAccess") { () async throws -> String in
      guard #available(iOS 26.1, *) else { return "unsupported" }
      return try await PhoneAlarms.requestAccess()
    }

    AsyncFunction("replaceAlarms") {
      (json: String, tint: String, takeIntents: String) async throws -> [String] in
      guard #available(iOS 26.1, *) else { return [] }
      return try await PhoneAlarms.replace(json: json, tint: tint, takeIntents: takeIntents)
    }

    AsyncFunction("cancelAlarms") { (ids: [String]) in
      guard #available(iOS 26.1, *) else { return }
      PhoneAlarms.cancel(ids)
    }

    AsyncFunction("cancelAllAlarms") { () -> Int in
      guard #available(iOS 26.1, *) else { return 0 }
      return try PhoneAlarms.cancelAll()
    }

    AsyncFunction("appleModelAvailability") { () -> String in
      #if canImport(FoundationModels)
        if #available(iOS 27.0, *) { return AppleModel.availability() }
      #endif
      return "unsupportedSystem"
    }

    AsyncFunction("appleModelRespond") { (request: String) async throws -> String in
      #if canImport(FoundationModels)
        if #available(iOS 27.0, *) { return try await AppleModel.respond(request) }
      #endif
      throw AppleModelFailure.unavailable("unsupportedSystem")
    }
  }
}
