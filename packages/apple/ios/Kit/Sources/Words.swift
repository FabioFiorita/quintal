import Foundation

public func words(_ key: String, _ values: [String] = [], in locale: Locale? = nil) -> String {
  let key = String.LocalizationValue(key)
  let sentence =
    locale.map { String(localized: LocalizedStringResource(key, locale: $0)) }
    ?? String(localized: key)
  return String(format: sentence, arguments: values)
}
