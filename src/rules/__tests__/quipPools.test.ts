import {
  builtInQuips,
  decodeQuipPool,
  DEFEAT_QUIPS,
  hydrateQuipPool,
  LAUNCH_LOGO_QUIPS,
  moveQuip,
  pickQuip,
  removeCustomQuip,
  resetQuipPool,
  upsertQuip,
  usableQuips,
  type StoredQuip,
} from '../quips';

let n = 0;
const newId = () => `new-${++n}`;
const custom = (text: string, id = `c-${text}`): StoredQuip => ({
  id,
  text,
  isNSFW: false,
  isEnabled: true,
});

describe('editable quip pools', () => {
  it('ships every line with a stable key, numbered within its voice', () => {
    const lines = builtInQuips('defeat');
    expect(lines).toHaveLength(DEFEAT_QUIPS.length);
    expect(lines[0]).toMatchObject({
      builtInKey: 'defeat.clean.0',
      voice: 'clean',
      text: 'Good game.',
    });
    const firstSpicy = DEFEAT_QUIPS.findIndex((q) => q.voice === 'spicy');
    expect(lines[firstSpicy]).toMatchObject({
      builtInKey: 'defeat.spicy.0',
      voice: 'spicy',
      text: DEFEAT_QUIPS[firstSpicy].text,
    });
    expect(new Set(lines.map((l) => l.builtInKey)).size).toBe(lines.length);
    // Lines without a voice keep the old key shape, so the secret editor's order survives.
    expect(builtInQuips('launchLogo')[1].builtInKey).toBe('launchLogo.1');
  });

  it('reads nothing saved as the shipped list', () => {
    expect(decodeQuipPool('pace', undefined, newId)).toEqual(builtInQuips('pace'));
    expect(decodeQuipPool('pace', [], newId)).toEqual(builtInQuips('pace'));
  });

  it('reads an old plain list of strings, taking keys and voices from the shipped lines', () => {
    const spicyLine = DEFEAT_QUIPS.find((q) => q.voice === 'spicy')!;
    const lines = decodeQuipPool('defeat', [spicyLine.text, 'My own line'], newId);
    const shipped = lines.find((l) => l.text === spicyLine.text)!;
    expect(shipped.voice).toBe('spicy');
    expect(shipped.builtInKey).toBeDefined();
    expect(lines.filter((l) => l.builtInKey !== undefined)).toHaveLength(DEFEAT_QUIPS.length);
    const mine = lines[lines.length - 1];
    expect(mine.text).toBe('My own line');
    expect(mine.builtInKey).toBeUndefined();
  });

  it('keeps an edited included line and custom lines after reloading', () => {
    const edited = { ...builtInQuips('victory')[1], text: 'Edited!' };
    const saved = [edited, custom('Mine')];
    const loaded = decodeQuipPool('victory', JSON.parse(JSON.stringify(saved)), newId);
    expect(loaded[1]).toMatchObject({ builtInKey: 'victory.clean.1', text: 'Edited!' });
    expect(loaded).toHaveLength(builtInQuips('victory').length + 1);
    expect(loaded[loaded.length - 1].text).toBe('Mine');
  });

  it('Reset to defaults restores shipped text with the same id and keeps custom lines', () => {
    const lines = upsertQuip(builtInQuips('pace'), {
      ...builtInQuips('pace')[0],
      id: 'kept-id',
      text: 'Changed',
    });
    const reset = resetQuipPool('pace', [...lines, custom('Mine')]);
    expect(reset[0]).toMatchObject({ id: 'kept-id', text: builtInQuips('pace')[0].text });
    expect(reset[reset.length - 1].text).toBe('Mine');
  });

  it('launch logo keeps the saved order, and Reset turns every shipped line back on', () => {
    const [a, b] = builtInQuips('launchLogo');
    const saved = [custom('First'), { ...b, isEnabled: false }, a];
    const loaded = hydrateQuipPool('launchLogo', saved);
    expect(loaded.map((l) => l.text)).toEqual(['First', b.text, a.text]);
    expect(usableQuips('launchLogo', loaded).map((l) => l.text)).toEqual(['First', a.text]);
    const reset = resetQuipPool('launchLogo', loaded);
    expect(reset.map((l) => l.text)).toEqual([a.text, b.text, 'First']);
    expect(reset.every((l) => l.isEnabled)).toBe(true);
  });

  it('adds shipped launch logo lines missing from the saved list at the end', () => {
    const loaded = hydrateQuipPool('launchLogo', [custom('Only mine')]);
    expect(loaded.map((l) => l.text)).toEqual([
      'Only mine',
      ...LAUNCH_LOGO_QUIPS.map((q) => q.text),
    ]);
  });

  it('picks from the shipped list when every line is empty', () => {
    const blank = builtInQuips('victory').map((l) => ({ ...l, text: '  ' }));
    expect(usableQuips('victory', blank).length).toBeGreaterThan(0);
  });

  it('never picks an NSFW line with NSFW off, even when it is the only custom line', () => {
    const lines = [...builtInQuips('defeat'), { ...custom('Spicy'), isNSFW: true }];
    for (const r of [0, 0.5, 0.999]) {
      expect(pickQuip(usableQuips('defeat', lines), false, 'x', () => r)).not.toBe('Spicy');
    }
  });

  it('deletes only custom lines', () => {
    const lines = [...builtInQuips('victory'), custom('Mine')];
    expect(removeCustomQuip(lines, 'c-Mine')).toHaveLength(lines.length - 1);
    expect(removeCustomQuip(lines, lines[0].id)).toHaveLength(lines.length);
  });

  it('moves a line up or down, not past the ends', () => {
    const lines = [custom('a'), custom('b'), custom('c')];
    expect(moveQuip(lines, 'c-b', -1).map((l) => l.text)).toEqual(['b', 'a', 'c']);
    expect(moveQuip(lines, 'c-c', 1).map((l) => l.text)).toEqual(['a', 'b', 'c']);
  });
});
