import { router, useLocalSearchParams } from 'expo-router';

import { useGame } from '../src/state';
import { SeatProfileSheet } from '../src/ui/play/SeatProfileSheet';

/** Seat options > Profile, for the seat in `seat`. */
export default function SeatProfileScreen() {
  const { seat } = useLocalSearchParams<{ seat: string }>();
  const seatIndex = Number(seat);
  const linkedProfileId = useGame((g) => g?.players[seatIndex]?.linkedProfileId);
  return (
    <SeatProfileSheet
      seatIndex={seatIndex}
      linkedProfileId={linkedProfileId}
      onClose={() => router.back()}
    />
  );
}
