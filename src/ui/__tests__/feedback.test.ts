import * as Haptics from 'expo-haptics';

import { damageTick, tapFeedback } from '../feedback';

const mockPlay = jest.fn();

jest.mock('../../../modules/tap-click', () => ({ TapClick: { play: () => mockPlay() } }));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

describe('tap feedback', () => {
  beforeEach(() => {
    mockPlay.mockReset();
    jest.mocked(Haptics.impactAsync).mockClear();
  });

  it('plays the keyboard click and a light haptic on every life tick', () => {
    damageTick();
    damageTick();
    expect(mockPlay).toHaveBeenCalledTimes(2);
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
  });

  it('keeps going when the click fails', () => {
    mockPlay.mockImplementation(() => {
      throw new Error('no audio');
    });
    expect(() => damageTick()).not.toThrow();
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  });

  it('plain button taps stay haptic only', () => {
    tapFeedback();
    expect(mockPlay).not.toHaveBeenCalled();
  });
});
