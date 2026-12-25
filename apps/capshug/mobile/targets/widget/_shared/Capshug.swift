import Foundation
import QuintalAppleKit
import SwiftUI

enum Capshug {
  static let appGroup =
    Bundle.main.bundleIdentifier?.hasPrefix("com.fabiofiorita.capshug.preview") == true
    ? "group.com.fabiofiorita.capshug.preview"
    : "group.com.fabiofiorita.meumedicamento"
  static let sessionKey = "capshug.session"
  static let violet = Color(light: 0x6d3be6, dark: 0x6d3be6)
  static let runningLow = Color(light: 0xb45309, dark: 0xfbbf24)
}
