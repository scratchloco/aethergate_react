/**
 * New player with just a name, so pickers can add someone on the spot. The full player
 * editor (colors, favorites, stats, deck links) arrives with the settings step.
 */
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { addPlayer, type PlayerProfile } from '../../state';
import { SheetPage } from '../components';
import { color, maxFontScale, radius, space, stroke, tap, type } from '../theme';

type Props = { onSaved: (profile: PlayerProfile) => void; onBack: () => void };

export function NewPlayerPage({ onSaved, onBack }: Props) {
  const [name, setName] = useState('');
  const canSave = name.trim().length > 0;
  const save = () => {
    const profile = addPlayer(name);
    if (profile) onSaved(profile);
  };
  return (
    <SheetPage
      title="New player"
      back={{ label: 'Cancel', onPress: onBack }}
      action={{ label: 'Save', onPress: save, disabled: !canSave }}
    >
      <View style={styles.field}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.label]}>
          Name
        </Text>
        <TextInput
          accessibilityLabel="Name"
          value={name}
          onChangeText={setName}
          placeholder="Player name"
          placeholderTextColor={color.text.tertiary}
          selectionColor={color.accent}
          autoFocus
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => canSave && save()}
          maxFontSizeMultiplier={maxFontScale}
          style={[type.body, styles.input]}
        />
      </View>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  label: { color: color.text.secondary },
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
