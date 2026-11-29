import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { removeCustomQuip, upsertQuip, type StoredQuip } from '../../src/rules';
import { quipsStore, services } from '../../src/state';
import { SecondaryButton, TextField } from '../../src/ui/components';
import { poolFromParam } from '../../src/ui/settings/quipPools';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { space } from '../../src/ui/theme';

/** Edit or add one quip line (Swift `QuipLineEditSheet`). Shipped lines cannot be deleted. */
export default function QuipLineScreen() {
  const params = useLocalSearchParams<{ pool: string; id?: string }>();
  const kind = poolFromParam(params.pool);
  const [original] = useState<StoredQuip | undefined>(() =>
    quipsStore.getState().pools[kind].find((l) => l.id === params.id),
  );
  const [text, setText] = useState(original?.text ?? '');
  const trimmed = text.trim();
  const isCustom = original !== undefined && original.builtInKey === undefined;

  const save = () => {
    if (!trimmed) return;
    const lines = quipsStore.getState().pools[kind];
    const line: StoredQuip = original
      ? { ...original, text: trimmed }
      : { id: services().newId(), text: trimmed, isNSFW: false, isEnabled: true };
    quipsStore.getState().setPool(kind, upsertQuip(lines, line));
    router.back();
  };

  const remove = () => {
    if (!original) return;
    Alert.alert('Delete this quip?', original.text, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const lines = quipsStore.getState().pools[kind];
          quipsStore.getState().setPool(kind, removeCustomQuip(lines, original.id));
          router.back();
        },
      },
    ]);
  };

  return (
    <SettingsPage
      title={original ? 'Edit quip' : 'Add custom quip'}
      back={{ label: 'Cancel', onPress: () => router.back() }}
      action={{ label: 'Save', onPress: save, disabled: !trimmed }}
    >
      <TextField
        label="Quip"
        placeholder="Line"
        value={text}
        onChangeText={setText}
        multiline
        autoFocus
      />
      {isCustom ? (
        <View style={styles.delete}>
          <SecondaryButton destructive icon="trash" label="Delete line" onPress={remove} />
        </View>
      ) : null}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  delete: { paddingTop: space.s },
});
