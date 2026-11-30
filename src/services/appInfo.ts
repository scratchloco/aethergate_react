/**
 * App version, build and device, for the feedback report and analytics user properties.
 * Swift `AppMetadata`. Read from the native app, so Expo Go shows Expo Go's own numbers.
 */
import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/** The Firestore rule needs non-empty strings, so a missing value is sent as this. */
const UNKNOWN = 'Unknown';

export type AppPlatform = 'ios' | 'android';

export function appPlatform(): AppPlatform {
  return Platform.OS === 'android' ? 'android' : 'ios';
}

export function appVersion(): string {
  return Application.nativeApplicationVersion || UNKNOWN;
}

export function appBuild(): string {
  return Application.nativeBuildVersion || UNKNOWN;
}

/** e.g. "iOS 18.1 · iPhone 15 Pro" or "Android 15 · Pixel 8". */
export function deviceLine(): string {
  const os = Device.osName || (appPlatform() === 'android' ? 'Android' : 'iOS');
  const version = Device.osVersion || UNKNOWN;
  const model = Device.modelName || UNKNOWN;
  return `${os} ${version} · ${model}`;
}
