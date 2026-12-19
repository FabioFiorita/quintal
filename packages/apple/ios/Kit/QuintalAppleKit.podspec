require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'QuintalAppleKit'
  s.version        = '1.0.0'
  s.summary        = 'What the Quintal apps widgets and Siri share: the session, App Group files and server calls.'
  s.license        = package['license']
  s.author         = 'Quintal'
  s.homepage       = 'https://github.com/FabioFiorita/quintal'
  s.platforms      = { :ios => '17.0' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/FabioFiorita/quintal.git' }

  s.frameworks = 'Foundation', 'Security', 'AppIntents', 'CoreSpotlight', 'SwiftUI', 'WidgetKit'
  s.source_files = 'Sources/*.swift'
  s.pod_target_xcconfig = { 'APPLICATION_EXTENSION_API_ONLY' => 'YES' }
end
