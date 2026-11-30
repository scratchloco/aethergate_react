Pod::Spec.new do |s|
  s.name           = 'TapClick'
  s.version        = '1.0.0'
  s.summary        = 'Plays the iOS keyboard click for life taps.'
  s.description    = 'Plays the iOS keyboard click (system sound 1104) for life taps.'
  s.license        = 'UNLICENSED'
  s.author         = 'AetherGate'
  s.homepage       = 'https://github.com/scratchloco/aethergate_react'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
