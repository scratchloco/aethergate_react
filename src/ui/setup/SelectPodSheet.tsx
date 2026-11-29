/**
 * Select Pod: saved pods ("Name", "N seats"); picking one starts the game and remembers it
 * as the last pod. Create Pod opens the pod editor (name, seats, a player per seat), which
 * Pod Manager in Settings also uses. Port of `PodSelectionSheetView` in
 * `SessionLaunchView.swift` and `PodEditorSheet` in `ProfilePodEditors.swift`.
 */
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { MAX_PLAYERS, MIN_PLAYERS } from '../../rules';
import {
  deletePodAndForget,
  podSeatCaption,
  savePodAndRemember,
  savedPlayers,
  savedPods,
  type Pod,
} from '../../state';
import { DEFAULT_POD_NAME } from '../../storage/pods';
import { PrimaryButton, Row, SecondaryButton, Sheet, SheetPage, Stepper } from '../components';
import { color, maxFontScale, radius, space, stroke, tap, type } from '../theme';
import { NewPlayerPage } from './NewPlayerPage';
import { PlayerPickerPage } from './PlayerPickerPage';
import { resizeSeats } from './setupSeats';

type Props = {
  onClose: () => void;
  /** Start the game with this pod. */
  onPick: (pod: Pod) => void;
  /** Why the last pick could not start a game. */
  error?: string;
};

/** The `/select-pod` sheet. */
export function SelectPodSheet(props: Props) {
  return (
    <Sheet>
      <PodList {...props} />
    </Sheet>
  );
}

function PodList({ onClose, onPick, error }: Props) {
  const [creating, setCreating] = useState(false);
  const [pods, setPods] = useState(savedPods);

  if (creating) {
    return (
      <PodEditor
        onDone={() => {
          setPods(savedPods());
          setCreating(false);
        }}
      />
    );
  }

  return (
    <SheetPage
      title="Select Pod"
      back={{ label: 'Done', onPress: onClose }}
      footer={<PrimaryButton label="Create Pod" icon="plus" onPress={() => setCreating(true)} />}
    >
      <View style={styles.list}>
        {error ? (
          <Text
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={maxFontScale}
            style={[type.caption, styles.secondary]}
          >
            {error}
          </Text>
        ) : null}
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.badge, styles.secondary]}>
          Pods
        </Text>
        {pods.map((pod) => (
          <Row
            key={pod.id}
            title={pod.name}
            subtitle={podSeatCaption(pod)}
            accessibilityHint="Starts a game with this pod."
            onPress={() => onPick(pod)}
          />
        ))}
        {pods.length === 0 ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
            No pods yet. Create one to start games with the same people in a tap.
          </Text>
        ) : null}
      </View>
    </SheetPage>
  );
}

type EditorPage =
  { name: 'editor' } | { name: 'pickPlayer'; seat: number } | { name: 'newPlayer'; seat: number };

type Draft = { name: string; seats: (string | undefined)[] };

/**
 * New or existing pod: name (default "Tuesday pod"), 2 to 6 seats, a player or Empty per seat,
 * Save (which also makes it the last pod). An existing pod can be deleted here (Swift: swipe
 * to delete in Pod Manager).
 */
export function PodEditor({ pod, onDone }: { pod?: Pod; onDone: () => void }) {
  const [page, setPage] = useState<EditorPage>({ name: 'editor' });
  const [players, setPlayers] = useState(savedPlayers);
  const [draft, setDraft] = useState<Draft>(() =>
    pod
      ? {
          name: pod.name,
          seats: resizeSeats(
            pod.seatProfileIds,
            Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, pod.seatProfileIds.length)),
          ),
        }
      : { name: DEFAULT_POD_NAME, seats: resizeSeats([], 4) },
  );
  const toEditor = () => setPage({ name: 'editor' });
  const setSeat = (seat: number, id: string | undefined) =>
    setDraft((d) => ({ ...d, seats: d.seats.map((s, i) => (i === seat ? id : s)) }));

  if (page.name === 'pickPlayer') {
    return (
      <PlayerPickerPage
        players={players}
        selectedId={draft.seats[page.seat]}
        noneLabel="Empty"
        onBack={toEditor}
        onAdd={() => setPage({ name: 'newPlayer', seat: page.seat })}
        onPick={(id) => {
          setSeat(page.seat, id);
          toEditor();
        }}
      />
    );
  }
  if (page.name === 'newPlayer') {
    return (
      <NewPlayerPage
        onBack={() => setPage({ name: 'pickPlayer', seat: page.seat })}
        onSaved={(profile) => {
          setPlayers(savedPlayers());
          setSeat(page.seat, profile.id);
          toEditor();
        }}
      />
    );
  }

  const nameOf = (id: string | undefined) =>
    (id && players.find((p) => p.id === id)?.displayName) || 'Empty';
  return (
    <SheetPage
      title={pod ? 'Edit pod' : 'New pod'}
      back={{ label: 'Cancel', onPress: onDone }}
      action={{
        label: 'Save',
        onPress: () => {
          savePodAndRemember({ id: pod?.id, name: draft.name, seatProfileIds: draft.seats });
          onDone();
        },
      }}
    >
      <View style={styles.field}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
          Name
        </Text>
        <TextInput
          accessibilityLabel="Pod name"
          value={draft.name}
          onChangeText={(name) => setDraft((d) => ({ ...d, name }))}
          placeholder={DEFAULT_POD_NAME}
          placeholderTextColor={color.text.tertiary}
          selectionColor={color.accent}
          autoCorrect={false}
          maxFontSizeMultiplier={maxFontScale}
          style={[type.body, styles.input]}
        />
      </View>
      <View style={styles.field}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
          Players
        </Text>
        <Stepper
          label="Players"
          value={draft.seats.length}
          min={MIN_PLAYERS}
          max={MAX_PLAYERS}
          onChange={(n) => setDraft((d) => ({ ...d, seats: resizeSeats(d.seats, n) }))}
        />
      </View>
      <View style={styles.list}>
        {draft.seats.map((id, seat) => (
          <Row
            key={seat}
            title={`Seat ${seat + 1}`}
            subtitle={nameOf(id)}
            accessibilityHint="Choose who sits here."
            onPress={() => setPage({ name: 'pickPlayer', seat })}
          />
        ))}
      </View>
      {pod ? (
        <SecondaryButton
          destructive
          icon="trash"
          label="Delete pod"
          onPress={() =>
            Alert.alert(`Delete ${pod.name}?`, 'Games already played stay in Game History.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
                style: 'destructive',
                onPress: () => {
                  deletePodAndForget(pod.id);
                  onDone();
                },
              },
            ])
          }
        />
      ) : null}
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  secondary: { color: color.text.secondary },
  list: { gap: space.s },
  field: { gap: space.xs },
  input: {
    minHeight: tap.minimum,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    color: color.text.primary,
  },
});
