/**
 * Seat options > Profile: choose a saved player for this seat (name, link and colors), or
 * add one. The profile editor for an already linked seat arrives with the settings step, so
 * for now a linked seat opens the same list to switch player.
 */
import { useState } from 'react';

import { linkSeatToPlayer, savedPlayers, type PlayerProfile } from '../../state';
import { Sheet } from '../components';
import { NewPlayerPage } from '../setup/NewPlayerPage';
import { PlayerPickerPage } from '../setup/PlayerPickerPage';

type Props = {
  visible: boolean;
  seatIndex: number;
  linkedProfileId?: string;
  onClose: () => void;
};

export function SeatProfileSheet({ visible, seatIndex, linkedProfileId, onClose }: Props) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      {visible ? (
        <ProfileFlow seatIndex={seatIndex} linkedProfileId={linkedProfileId} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}

function ProfileFlow({
  seatIndex,
  linkedProfileId,
  onClose,
}: {
  seatIndex: number;
  linkedProfileId?: string;
  onClose: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [players] = useState<PlayerProfile[]>(savedPlayers);
  const pick = (id: string) => {
    linkSeatToPlayer(seatIndex, id);
    onClose();
  };
  if (adding) {
    return <NewPlayerPage onBack={() => setAdding(false)} onSaved={(p) => pick(p.id)} />;
  }
  return (
    <PlayerPickerPage
      title={linkedProfileId ? 'Switch player' : 'Choose player'}
      players={players}
      selectedId={linkedProfileId}
      onBack={onClose}
      onAdd={() => setAdding(true)}
      onPick={(id) => (id ? pick(id) : onClose())}
    />
  );
}
