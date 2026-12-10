require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'QuintalApple'
  s.version        = '1.0.0'
  s.summary        = 'Reloads the Quintal apps widgets and cancels their alarms from JavaScript.'
  s.license        = package['license']
  s.author         = 'Quintal'
  s.homepage       = 'https://github.com/FabioFiorita/quintal'
  s.platforms      = { :ios => '17.0' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/FabioFiorita/quintal.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'WidgetKit'
  s.weak_frameworks = 'AlarmKit'

  s.source_files = 'Module/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
