import { router, useLocalSearchParams } from 'expo-router';

import { useGame } from '../src/state';
import { SeatColorSheet } from '../src/ui/play/SeatColorSheet';

/** Seat options > Color, for the seat in `seat`. */
export default function SeatColorScreen() {
  const { seat } = useLocalSearchParams<{ seat: string }>();
  const seatIndex = Number(seat);
  const player = useGame((g) => g?.players[seatIndex]);
  if (!player) return null;
  return <SeatColorSheet player={player} seatIndex={seatIndex} onClose={() => router.back()} />;
}
