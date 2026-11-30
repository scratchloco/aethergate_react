import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { isOrderedPool, moveQuip, upsertQuip, type StoredQuip } from '../../src/rules';
import { quipsStore, useQuipPool, useVoice, useVoiceText, visibleQuips } from '../../src/state';
import { Icon, SecondaryButton, SectionFooter, SettingsSection } from '../../src/ui/components';
import { longPressFeedback, tapFeedback } from '../../src/ui/feedback';
import { poolFromParam, QUIP_POOL_INFO } from '../../src/ui/settings/quipPools';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, opacity, space, tap, type } from '../../src/ui/theme';

const ICON = 16;

/**
 * One quip list. Port of `TaggedQuipsPoolEditorView.swift` (Included and Custom sections) and,
 * for the launch logo, `LaunchLogoSecretQuipsEditorView.swift` (one ordered list with an on/off
 * per line; up and down buttons stand in for drag to reorder). No NSFW tags for now.
 */
export default function QuipPoolScreen() {
  const kind = poolFromParam(useLocalSearchParams<{ pool: string }>().pool);
  const info = QUIP_POOL_INFO[kind];
  const footer = info.footer(useVoiceText());
  // Included quips list the current voice's lines; switch Clean voice to edit the other set.
  const lines = visibleQuips(useQuipPool(kind), useVoice());
  const ordered = isOrderedPool(kind);
  const edit = (line?: StoredQuip) =>
    router.push(
      line
        ? `/settings/quip-line?pool=${kind}&id=${encodeURIComponent(line.id)}`
        : `/settings/quip-line?pool=${kind}`,
    );
  const save = (next: StoredQuip[]) => quipsStore.getState().setPool(kind, next);
  const all = () => quipsStore.getState().pools[kind];

  const addButton = <SecondaryButton icon="plus" label="Add custom quip" onPress={() => edit()} />;
  const reset = (
    <View style={styles.group}>
      <SecondaryButton
        label="Reset to defaults"
        accessibilityHint="Restores included quips to shipped defaults. Custom quips are kept."
        onPress={() => {
          longPressFeedback();
          quipsStore.getState().reset(kind);
        }}
      />
      <SectionFooter text="Reset restores all included quips and keeps your custom lines." />
    </View>
  );

  if (ordered) {
    return (
      <SettingsPage title={info.title} back={{ label: 'Done', onPress: () => router.back() }}>
        <SettingsSection title="Sequence" footer={footer}>
          {lines.map((line, i) => (
            <View key={line.id} style={styles.orderedRow}>
              <Switch
                accessibilityLabel={`Active: ${line.text}`}
                value={line.isEnabled}
                onValueChange={(on) => save(upsertQuip(all(), { ...line, isEnabled: on }))}
                trackColor={{ true: color.accent, false: color.line.subtle }}
                thumbColor={color.overlayText}
                ios_backgroundColor={color.line.subtle}
              />
              <QuipText line={line} dim={!line.isEnabled} onPress={() => edit(line)} />
              <IconButton
                icon="moveUp"
                label={`Move up: ${line.text}`}
                disabled={i === 0}
                onPress={() => save(moveQuip(all(), line.id, -1))}
              />
              <IconButton
                icon="moveDown"
                label={`Move down: ${line.text}`}
                disabled={i === lines.length - 1}
                onPress={() => save(moveQuip(all(), line.id, 1))}
              />
            </View>
          ))}
          {addButton}
        </SettingsSection>
        {reset}
      </SettingsPage>
    );
  }

  const included = lines.filter((l) => l.builtInKey !== undefined);
  const custom = lines.filter((l) => l.builtInKey === undefined);
  return (
    <SettingsPage title={info.title} back={{ label: 'Done', onPress: () => router.back() }}>
      <SettingsSection title="Included quips" footer={footer}>
        {included.map((line) => (
          <QuipText key={line.id} line={line} onPress={() => edit(line)} />
        ))}
      </SettingsSection>
      <SettingsSection title="Custom quips">
        {custom.length === 0 ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            Your own lines show here and are picked along with the included ones.
          </Text>
        ) : null}
        {custom.map((line) => (
          <QuipText key={line.id} line={line} onPress={() => edit(line)} />
        ))}
        {addButton}
      </SettingsSection>
      {reset}
    </SettingsPage>
  );
}

/** Pencil and the line; the whole row opens the line editor. */
function QuipText({
  line,
  dim,
  onPress,
}: {
  line: StoredQuip;
  dim?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Edit quip: ${line.text}`}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}
    >
      <Icon name="pencil" size={ICON} color={color.text.primary} />
      <Text
        maxFontSizeMultiplier={maxFontScale}
        numberOfLines={3}
        style={[type.body, styles.text, dim && styles.dim]}
      >
        {line.text}
      </Text>
    </Pressable>
  );
}

function IconButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'moveUp' | 'moveDown';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconButton,
        (pressed || disabled) && styles.pressed,
        disabled && styles.dim,
      ]}
    >
      <Icon name={icon} size={ICON} color={color.text.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s },
  orderedRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  line: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    minHeight: tap.minimum,
  },
  text: { flex: 1, color: color.text.primary },
  secondary: { color: color.text.secondary },
  dim: { opacity: opacity.disabled },
  pressed: { opacity: opacity.pressed },
  iconButton: {
    width: tap.minimum,
    height: tap.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
