/**
 * Bug / Feedback reports, written to the Firestore `feedback` collection. Port of
 * `FeedbackSubmissionService.swift`. The server side (rules and the "email new feedback"
 * function) lives in the Swift repo's `firebase/` folder and already accepts Android.
 */
import { voiceText, type Voice, type VoiceLineKey } from '../rules/voice';
import { appBuild, appPlatform, appVersion, deviceLine } from './appInfo';
import { firebase } from './firebase';

export const FEEDBACK_MAX_LENGTH = 5000;
/** Firestore queues writes while offline and never finishes, so give up after this long. */
export const FEEDBACK_TIMEOUT_MS = 15_000;
export const SUPPORT_EMAIL = 'aethergateapp@gmail.com';
export const REDDIT_URL = 'https://www.reddit.com/r/AetherGate/';

export type FeedbackCategory = 'bug' | 'feedback' | 'featureRequest';

export const FEEDBACK_CATEGORIES: readonly {
  value: FeedbackCategory;
  /** Segmented button. */
  label: string;
  /** Screen-reader name. */
  reportLabel: string;
  /** The message box placeholder, in the current voice. */
  placeholder: VoiceLineKey;
}[] = [
  {
    value: 'bug',
    label: 'Bug',
    reportLabel: 'Bug report',
    placeholder: 'bugPlaceholder',
  },
  {
    value: 'feedback',
    label: 'Feedback',
    reportLabel: 'Feedback',
    placeholder: 'feedbackPlaceholder',
  },
  {
    value: 'featureRequest',
    label: 'Feature',
    reportLabel: 'Feature request',
    placeholder: 'featurePlaceholder',
  },
];

export type FeedbackErrorCode =
  'message_empty' | 'message_too_long' | 'permission_denied' | 'network_unavailable' | 'unknown';

export class FeedbackError extends Error {
  constructor(readonly code: FeedbackErrorCode) {
    super(code);
    this.name = 'FeedbackError';
  }
}

const CONNECTION_MESSAGE = `Couldn't send your report. Check your connection and try again, or email ${SUPPORT_EMAIL}.`;

/** What the player sees for each failure (never a raw error). The connection message never changes. */
export function feedbackErrorMessage(code: FeedbackErrorCode, voice: Voice): string {
  switch (code) {
    case 'message_empty':
      return voiceText(voice).feedbackEmpty;
    case 'message_too_long':
      return voiceText(voice).feedbackTooLong;
    default:
      return CONNECTION_MESSAGE;
  }
}

/** UTF-8 bytes of a string. */
function utf8Length(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/**
 * Length as checked against `FEEDBACK_MAX_LENGTH`: UTF-8 bytes of the trimmed text. Never
 * smaller than what the Firestore rule (`message.size() <= 5000`) counts, so anything that
 * passes here passes the rule.
 */
export function measuredLength(message: string): number {
  return utf8Length(message.trim());
}

export type FeedbackDocument = {
  category: FeedbackCategory;
  message: string;
  app_version: string;
  build: string;
  platform: 'ios' | 'android';
  device: string;
  status: 'new';
};

/** Writes one report; adds `created_at` as the server time. Swapped out by tests. */
export type FeedbackWriter = (doc: FeedbackDocument) => Promise<void>;

const firestoreWriter: FeedbackWriter = async (doc) => {
  const fb = firebase();
  if (!fb) throw new FeedbackError('unknown');
  const { getFirestore, collection, addDoc, serverTimestamp } = fb.firestore;
  await addDoc(collection(getFirestore(), 'feedback'), {
    ...doc,
    created_at: serverTimestamp(),
  });
};

/** Maps a Firestore error (`firestore/permission-denied`, ...) to a feedback error. */
export function feedbackErrorFrom(error: unknown): FeedbackError {
  if (error instanceof FeedbackError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === 'firestore/permission-denied') return new FeedbackError('permission_denied');
  if (code === 'firestore/unavailable' || code === 'firestore/deadline-exceeded') {
    return new FeedbackError('network_unavailable');
  }
  return new FeedbackError('unknown');
}

/** Races the write against the timeout; a timeout counts as no connection. */
function withTimeout(write: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new FeedbackError('network_unavailable')), ms);
    write.then(
      () => {
        clearTimeout(timer);
        resolve();
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Sends a report. Throws `FeedbackError`. */
export async function submitFeedback(
  category: FeedbackCategory,
  message: string,
  options: { writer?: FeedbackWriter; timeoutMs?: number } = {},
): Promise<void> {
  const trimmed = message.trim();
  if (trimmed.length === 0) throw new FeedbackError('message_empty');
  if (utf8Length(trimmed) > FEEDBACK_MAX_LENGTH) throw new FeedbackError('message_too_long');
  const doc: FeedbackDocument = {
    category,
    message: trimmed,
    app_version: appVersion(),
    build: appBuild(),
    platform: appPlatform(),
    device: deviceLine(),
    status: 'new',
  };
  const writer = options.writer ?? firestoreWriter;
  try {
    await withTimeout(writer(doc), options.timeoutMs ?? FEEDBACK_TIMEOUT_MS);
  } catch (error) {
    throw feedbackErrorFrom(error);
  }
}
