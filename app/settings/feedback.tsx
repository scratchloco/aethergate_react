import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, Linking, StyleSheet, Text, View } from 'react-native';

import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_MAX_LENGTH,
  feedbackErrorMessage,
  measuredLength,
  REDDIT_URL,
  submitFeedback,
  type FeedbackCategory,
  type FeedbackErrorCode,
  FeedbackError,
} from '../../src/services/feedback';
import {
  feedbackFormOpened,
  feedbackReportFailed,
  feedbackReportSubmitted,
} from '../../src/services/telemetry';
import { currentVoice, useVoiceText } from '../../src/state';
import { Chip, LogoLoader, Row, SettingsSection, TextField } from '../../src/ui/components';
import { successFeedback, tapFeedback } from '../../src/ui/feedback';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, space, type } from '../../src/ui/theme';

/**
 * Bug / Feedback form. Port of `FeedbackFormView` (SettingsComponents.swift): pick a category,
 * write a message (up to 5000, counted like the server counts), Send. Sent straight to
 * Firestore; gives up after 15 seconds without a connection.
 */
export default function FeedbackScreen() {
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const t = useVoiceText();

  useEffect(() => {
    feedbackFormOpened();
  }, []);

  const length = measuredLength(message);
  const tooLong = length > FEEDBACK_MAX_LENGTH;
  const canSend = !sending && length > 0 && !tooLong;
  const current = FEEDBACK_CATEGORIES.find((c) => c.value === category) ?? FEEDBACK_CATEGORIES[0];

  const send = async () => {
    if (!canSend) return;
    tapFeedback();
    setSending(true);
    AccessibilityInfo.announceForAccessibility('Sending report');
    try {
      await submitFeedback(category, message);
      feedbackReportSubmitted('server', category);
      successFeedback();
      setSending(false);
      Alert.alert('Thanks!', t.feedbackSentBody, [{ text: 'OK', onPress: () => router.back() }]);
    } catch (error) {
      const code: FeedbackErrorCode = error instanceof FeedbackError ? error.code : 'unknown';
      feedbackReportFailed(category, code);
      setSending(false);
      Alert.alert("Couldn't send report", feedbackErrorMessage(code, currentVoice()));
    }
  };

  return (
    <SettingsPage
      title="Bug / Feedback"
      back={{ label: 'Cancel', onPress: () => !sending && router.back() }}
      action={{
        label: 'Send',
        accessibilityHint: 'Sends your report to the AetherGate team',
        onPress: () => void send(),
        disabled: !canSend,
      }}
    >
      <SettingsSection title="What's this about?">
        <View style={styles.segmented} accessibilityRole="radiogroup">
          {FEEDBACK_CATEGORIES.map((c) => (
            <Chip
              key={c.value}
              fill
              label={c.label}
              accessibilityLabel={c.reportLabel}
              selected={category === c.value}
              disabled={sending}
              onPress={() => setCategory(c.value)}
            />
          ))}
        </View>
      </SettingsSection>

      <SettingsSection title="Your message">
        <TextField
          label="Your message"
          placeholder={t[current.placeholder]}
          value={message}
          onChangeText={setMessage}
          multiline
          editable={!sending}
        />
        <Text
          maxFontSizeMultiplier={maxFontScale}
          accessibilityLabel={`${length} of ${FEEDBACK_MAX_LENGTH} characters used`}
          accessibilityLiveRegion={tooLong ? 'polite' : 'none'}
          style={[type.caption, styles.count, tooLong && styles.countOver]}
        >
          {length} / {FEEDBACK_MAX_LENGTH}
        </Text>
        {sending ? (
          <View style={styles.sending}>
            <LogoLoader variant="inline" accessibilityLabel="Sending report" />
          </View>
        ) : null}
      </SettingsSection>

      <SettingsSection
        title="Community"
        footer="Your report is sent directly to the AetherGate team. We only receive your message, app version, and device info."
      >
        <Row
          title="Visit r/AetherGate on Reddit"
          disabled={sending}
          accessibilityHint="Opens Reddit"
          onPress={() => {
            Linking.openURL(REDDIT_URL).catch(() => {});
          }}
        />
      </SettingsSection>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', gap: space.s },
  count: { alignSelf: 'flex-end', color: color.text.tertiary, marginTop: space.s },
  countOver: { color: color.danger },
  sending: { alignItems: 'center', marginTop: space.s },
});
