/**
 * The native Firebase modules, loaded only when they are in the app. Expo Go and Jest have no
 * Firebase, so everything here quietly does nothing there (analytics) or fails with a clear
 * error (feedback). Start-up order matches the Swift app: App Check first, then everything else.
 *
 * App Check (05-services.md):
 * - Release builds (APP_VARIANT=production): App Attest with DeviceCheck fallback on iOS,
 *   Play Integrity on Android.
 * - Development and preview builds ("AetherGate Dev"): the debug provider. Preview builds read a
 *   debug token registered in the Firebase console from the APP_CHECK_DEBUG_TOKEN build
 *   variable (an EAS secret, never in the repo); without it, the native SDK makes one and logs it.
 */
import Constants from 'expo-constants';

type FirebaseApp = typeof import('@react-native-firebase/app');
type AnalyticsModule = typeof import('@react-native-firebase/analytics');
type AppCheckModule = typeof import('@react-native-firebase/app-check');
type FirestoreModule = typeof import('@react-native-firebase/firestore');

export type FirebaseModules = {
  app: FirebaseApp;
  analytics: AnalyticsModule;
  appCheck: AppCheckModule;
  firestore: FirestoreModule;
};

let modules: FirebaseModules | null | undefined;

function hasNativeFirebase(): boolean {
  // Expo Go runs our JS without our native code; Jest has no native code at all.
  return Constants.executionEnvironment !== 'storeClient' && process.env.NODE_ENV !== 'test';
}

/** The Firebase modules, or undefined when this app has no native Firebase (Expo Go, tests). */
export function firebase(): FirebaseModules | undefined {
  if (modules !== undefined) return modules ?? undefined;
  if (!hasNativeFirebase()) {
    modules = null;
    return undefined;
  }
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    modules = {
      app: require('@react-native-firebase/app'),
      analytics: require('@react-native-firebase/analytics'),
      appCheck: require('@react-native-firebase/app-check'),
      firestore: require('@react-native-firebase/firestore'),
    };
    /* eslint-enable @typescript-eslint/no-require-imports */
    // Throws when the native module is missing.
    modules.app.getApp();
  } catch (error) {
    if (__DEV__) console.warn('Firebase is not available in this build:', error);
    modules = null;
  }
  return modules ?? undefined;
}

type Extra = { appVariant?: string; appCheckDebugToken?: string };

function extra(): Extra {
  return (Constants.expoConfig?.extra ?? {}) as Extra;
}

export function isProductionVariant(): boolean {
  return extra().appVariant === 'production';
}

let started = false;

/** Turns on App Check and sets analytics collection. Call once at start, before any Firestore call. */
export function startFirebase(): void {
  if (started) return;
  started = true;
  const fb = firebase();
  if (!fb) return;
  try {
    const production = isProductionVariant();
    const debugToken = production ? undefined : extra().appCheckDebugToken || undefined;
    const provider = new fb.appCheck.ReactNativeFirebaseAppCheckProvider();
    provider.configure({
      apple: production
        ? { provider: 'appAttestWithDeviceCheckFallback' }
        : { provider: 'debug', debugToken },
      android: production ? { provider: 'playIntegrity' } : { provider: 'debug', debugToken },
    });
    fb.appCheck.initializeAppCheck(fb.app.getApp(), {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    if (__DEV__) console.warn('App Check did not start:', error);
  }
  // Keep `npx expo start` sessions out of the numbers; events are still logged to the console.
  // Preview builds are not __DEV__ and report to the "AetherGate Dev" apps in Firebase.
  fb.analytics.setAnalyticsCollectionEnabled(fb.analytics.getAnalytics(), !__DEV__).catch(() => {});
}
