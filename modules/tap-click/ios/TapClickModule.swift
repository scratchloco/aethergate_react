import AudioToolbox
import ExpoModulesCore

/// The iOS keyboard click, the same sound the Swift app plays on every life change.
private let keyboardClick: SystemSoundID = 1104

public class TapClickModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TapClick")

    // System sounds start at once, follow the silent switch and the Keyboard Clicks setting,
    // and mix with music, so fast holds never lag behind the haptic.
    Function("play") {
      AudioServicesPlaySystemSound(keyboardClick)
    }
  }
}
