import { seatControls } from '../seatView';
import type { SeatRoleKind } from '../swipe';

const view = (
  role: SeatRoleKind,
  extra: { optionsOpen?: boolean; lostForGood?: boolean } = {},
) => ({
  role,
  optionsOpen: false,
  lostForGood: false,
  ...extra,
});

describe('seatControls', () => {
  it('shows the - and + marks on the poison editor', () => {
    expect(seatControls(view('toxicEditor'), false).showSigns).toBe(true);
  });

  it('shows the - and + marks on the commander damage editor', () => {
    expect(seatControls(view('commanderEditor'), false).showSigns).toBe(true);
  });

  it('keeps the editor marks in distraction free, but hides them on life seats', () => {
    expect(seatControls(view('toxicEditor'), true).showSigns).toBe(true);
    expect(seatControls(view('commanderEditor'), true).showSigns).toBe(true);
    expect(seatControls(view('normal'), true).showSigns).toBe(false);
    expect(seatControls(view('normal'), false).showSigns).toBe(true);
  });

  it('shows no marks on focus seats, open options or a seat lost for good', () => {
    expect(seatControls(view('incomingFocus'), false).showSigns).toBe(false);
    expect(seatControls(view('outgoingFocus'), false).showSigns).toBe(false);
    expect(seatControls(view('toxicEditor', { optionsOpen: true }), false).showSigns).toBe(false);
    expect(seatControls(view('normal', { lostForGood: true }), false).showSigns).toBe(false);
  });
});
