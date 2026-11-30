import { versionLabel } from '../versionLabel';

describe('Settings version footer', () => {
  it('shows the build number of the installed app', () => {
    // EAS keeps store build numbers remotely, so the app config's buildNumber is not the
    // real one: the footer must read the native build number.
    expect(versionLabel('2026.48.0', '6')).toEqual({
      version: '2026.48.0',
      build: '6',
      isBeta: false,
    });
  });

  it('falls back to build 1 when the native build number is missing', () => {
    expect(versionLabel('2026.48.0', null).build).toBe('1');
    expect(versionLabel('2026.48.0', '').build).toBe('1');
  });

  it('marks 0.x versions as beta and calendar versions as not', () => {
    expect(versionLabel('0.1.0', '3').isBeta).toBe(true);
    expect(versionLabel('2026.48.0', '6').isBeta).toBe(false);
  });

  it('falls back to 0.1.0 when the config has no version', () => {
    expect(versionLabel(undefined, '1')).toEqual({ version: '0.1.0', build: '1', isBeta: true });
  });
});
