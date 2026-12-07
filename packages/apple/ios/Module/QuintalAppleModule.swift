import ExpoModulesCore
import WidgetKit

public class QuintalAppleModule: Module {
  public func definition() -> ModuleDefinition {
    Name("QuintalApple")

    Function("reloadAllTimelines") {
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
}
