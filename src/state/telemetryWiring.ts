/**
 * Connects analytics to the stores: the match context reads the current settings and clock,
 * and user properties are refreshed at start, when Settings closes and when the number of
 * saved players or pods changes (Swift `RootView` and `SettingsView`).
 */
import { setTelemetryEnv, syncUserProperties } from '../services/telemetry';
import { listPods } from '../storage/pods';
import { listProfiles } from '../storage/profiles';
import { quipsStore } from './quipsStore';
import { hasServices, services } from './services';
import { settingsStore } from './settingsStore';

export function wireTelemetry(): void {
  setTelemetryEnv(() => ({
    settings: settingsStore.getState().settings,
    now: hasServices() ? services().now() : Date.now(),
  }));
}

export function syncUserPropertiesNow(): void {
  if (!hasServices()) return;
  const { db } = services();
  syncUserProperties({
    settings: settingsStore.getState().settings,
    defeatQuips: quipsStore.getState().pools.defeat,
    profileCount: listProfiles(db).length,
    podCount: listPods(db).length,
  });
}
