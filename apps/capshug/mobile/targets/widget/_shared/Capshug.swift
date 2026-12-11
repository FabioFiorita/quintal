import Foundation
import SwiftUI
import UIKit

enum Capshug {
  static let appGroup = "group.com.fabiofiorita.meumedicamento"
  static let sessionKey = "capshug.session"
  static let scheme = "capshug"
  static let violet = Color(red: 109 / 255, green: 59 / 255, blue: 230 / 255)
  static let runningLow = Color(
    UIColor { traits in
      traits.userInterfaceStyle == .dark
        ? UIColor(red: 251 / 255, green: 191 / 255, blue: 36 / 255, alpha: 1)
        : UIColor(red: 180 / 255, green: 83 / 255, blue: 9 / 255, alpha: 1)
    })
}
