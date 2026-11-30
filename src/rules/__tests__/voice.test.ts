import {
  builtInQuips,
  decodeQuipPool,
  DEFEAT_QUIPS,
  FALLBACK_QUIPS,
  GO_LAST_QUIPS,
  LAUNCH_LOGO_QUIPS,
  PACE_QUIPS,
  pickQuip,
  quipsForVoice,
  usableQuips,
  VICTORY_QUIPS,
  type StoredQuip,
} from '../quips';
import { DEFAULT_VOICE, VOICE_LINES, voiceFor, voiceText, type VoiceLineKey } from '../voice';

const custom = (text: string): StoredQuip => ({
  id: `c-${text}`,
  text,
  isNSFW: false,
  isEnabled: true,
});

describe('voices', () => {
  it('is Spicy unless Clean voice is on', () => {
    expect(DEFAULT_VOICE).toBe('spicy');
    expect(voiceFor(false)).toBe('spicy');
    expect(voiceFor(true)).toBe('clean');
  });

  it('keeps Spicy lines about as short as Clean ones (the home tagline is the approved exception)', () => {
    // A few approved short lines run a word longer; nothing grows by more than 8 characters.
    const tooLong = (Object.keys(VOICE_LINES) as VoiceLineKey[]).filter(
      (k) => k !== 'homeTagline' && VOICE_LINES[k].spicy.length > VOICE_LINES[k].clean.length + 8,
    );
    expect(tooLong).toEqual([]);
  });

  it('gives each voice its own text', () => {
    expect(voiceText('clean').homeTagline).toBe(
      'Simple life tracking for Commander. Big numbers, no clutter.',
    );
    expect(voiceText('spicy').homeTagline).toBe(
      "Simple life tracking for Commander. You'll still lose, but now with accurate numbers.",
    );
    expect(voiceText('spicy')).toBe(voiceText('spicy'));
  });
});

describe('quips in two voices', () => {
  const pools = { DEFEAT_QUIPS, VICTORY_QUIPS, PACE_QUIPS, GO_LAST_QUIPS };

  it('ships no NSFW lines', () => {
    for (const lines of [...Object.values(pools), LAUNCH_LOGO_QUIPS]) {
      expect(lines.filter((l) => l.isNSFW)).toEqual([]);
    }
  });

  it('ships Clean and Spicy lines in every voiced pool', () => {
    for (const lines of Object.values(pools)) {
      expect(lines.some((l) => l.voice === 'clean')).toBe(true);
      expect(lines.some((l) => l.voice === 'spicy')).toBe(true);
      expect(lines.every((l) => l.voice !== undefined)).toBe(true);
    }
    expect(LAUNCH_LOGO_QUIPS.every((l) => l.voice === undefined)).toBe(true);
  });

  it("picks only the voice's own lines plus custom lines", () => {
    const lines = [...builtInQuips('victory'), custom('Mine')];
    const clean = usableQuips('victory', lines, 'clean').map((l) => l.text);
    expect(clean).toEqual([
      ...VICTORY_QUIPS.filter((l) => l.voice === 'clean').map((l) => l.text),
      'Mine',
    ]);
    const spicy = usableQuips('victory', lines, 'spicy').map((l) => l.text);
    expect(spicy).toContain("You won. Don't make it your whole personality.");
    expect(spicy).toContain('Mine');
    expect(spicy).not.toContain('Well played.');
    for (const r of [0, 0.4, 0.999]) {
      const picked = pickQuip(usableQuips('victory', lines, 'clean'), false, 'x', () => r);
      expect(clean).toContain(picked);
    }
  });

  it('falls back to that voice’s shipped lines when every line is empty', () => {
    const blank = builtInQuips('pace').map((l) => ({ ...l, text: ' ' }));
    const usable = usableQuips('pace', blank, 'clean');
    expect(usable.map((l) => l.text)).toEqual(
      PACE_QUIPS.filter((l) => l.voice === 'clean').map((l) => l.text),
    );
  });

  it('replaces saved lines under the old keys with the shipped lines and keeps custom lines', () => {
    const old = [
      {
        id: 'defeat.0',
        text: 'Old shipped line',
        isNSFW: true,
        isEnabled: true,
        builtInKey: 'defeat.0',
      },
      custom('Mine'),
    ];
    const loaded = decodeQuipPool('defeat', JSON.parse(JSON.stringify(old)), () => 'new');
    expect(loaded.map((l) => l.text)).toEqual([...DEFEAT_QUIPS.map((l) => l.text), 'Mine']);
    expect(loaded.some((l) => l.isNSFW)).toBe(false);
  });

  it('keeps a saved shipped line in its catalog voice', () => {
    const [first] = builtInQuips('defeat');
    const saved = [{ ...first, text: 'Edited', voice: 'spicy' }];
    const loaded = decodeQuipPool('defeat', JSON.parse(JSON.stringify(saved)), () => 'new');
    expect(loaded[0]).toMatchObject({ text: 'Edited', voice: 'clean' });
  });

  it('lists custom lines in both voices', () => {
    const lines = [...builtInQuips('defeat'), custom('Mine')];
    expect(quipsForVoice(lines, 'clean').map((l) => l.text)).toContain('Mine');
    expect(quipsForVoice(lines, 'spicy').map((l) => l.text)).toContain('Mine');
  });

  it('has a fallback per voice', () => {
    expect(FALLBACK_QUIPS.defeat).toEqual({
      clean: 'Good game.',
      spicy: 'You died. Statistically, it was your fault.',
    });
    expect(FALLBACK_QUIPS.victory.spicy).toBe("You won. Don't make it your whole personality.");
  });
});
