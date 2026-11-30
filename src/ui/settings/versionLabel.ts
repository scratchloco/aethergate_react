/**
 * What the Settings version footer shows: "Beta" pill (while the version starts with 0) and
 * "version (build)". The build comes from the installed app (expo-application), because EAS
 * keeps store build numbers remotely and the app config's `buildNumber` is not the real one.
 */
export type VersionLabel = { version: string; build: string; isBeta: boolean };

export function versionLabel(
  configVersion: string | undefined,
  nativeBuild: string | null | undefined,
): VersionLabel {
  const version = configVersion ?? '0.1.0';
  return { version, build: nativeBuild || '1', isBeta: version.split('.')[0] === '0' };
}
