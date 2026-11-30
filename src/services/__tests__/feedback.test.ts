/** Port of the Swift `FeedbackLengthTests`, plus the 15 s timeout and error mapping. */
import {
  FEEDBACK_MAX_LENGTH,
  FEEDBACK_TIMEOUT_MS,
  FeedbackError,
  feedbackErrorFrom,
  feedbackErrorMessage,
  measuredLength,
  submitFeedback,
  type FeedbackDocument,
} from '../feedback';

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
    return undefined;
  } catch (error) {
    return error instanceof FeedbackError ? error.code : 'not a FeedbackError';
  }
}

describe('measuredLength', () => {
  it('counts UTF-8 bytes of the trimmed text', () => {
    expect(measuredLength('  hi \n')).toBe(2);
    expect(measuredLength('é')).toBe(2);
    expect(measuredLength('😀')).toBe(4);
  });
});

describe('submitFeedback', () => {
  it('rejects an over-long message before the network', async () => {
    const writer = jest.fn(async () => {});
    const message = 'é'.repeat(FEEDBACK_MAX_LENGTH / 2 + 1);
    expect(await codeOf(submitFeedback('bug', message, { writer }))).toBe('message_too_long');
    expect(writer).not.toHaveBeenCalled();
  });

  it('accepts exactly the limit', async () => {
    const writer = jest.fn(async () => {});
    await submitFeedback('bug', 'a'.repeat(FEEDBACK_MAX_LENGTH), { writer });
    expect(writer).toHaveBeenCalledTimes(1);
  });

  it('rejects an empty message', async () => {
    const writer = jest.fn(async () => {});
    expect(await codeOf(submitFeedback('feedback', '  \n ', { writer }))).toBe('message_empty');
    expect(writer).not.toHaveBeenCalled();
  });

  it('sends the same fields as the Swift app, with the message trimmed', async () => {
    let sent: FeedbackDocument | undefined;
    await submitFeedback('featureRequest', '  More dice  ', {
      writer: async (doc) => {
        sent = doc;
      },
    });
    expect(sent).toMatchObject({
      category: 'featureRequest',
      message: 'More dice',
      platform: 'ios',
      status: 'new',
    });
    expect(Object.keys(sent ?? {}).sort()).toEqual(
      ['app_version', 'build', 'category', 'device', 'message', 'platform', 'status'].sort(),
    );
    for (const key of ['app_version', 'build', 'device'] as const) {
      expect(sent?.[key].length).toBeGreaterThan(0);
    }
  });

  it('gives up after 15 seconds when the write never finishes (offline)', async () => {
    jest.useFakeTimers();
    try {
      const pending = codeOf(
        submitFeedback('bug', 'hello', { writer: () => new Promise(() => {}) }),
      );
      jest.advanceTimersByTime(FEEDBACK_TIMEOUT_MS - 1);
      await Promise.resolve();
      jest.advanceTimersByTime(1);
      expect(await pending).toBe('network_unavailable');
    } finally {
      jest.useRealTimers();
    }
  });

  it('maps Firestore errors to the report errors', async () => {
    const fail = (code: string) => async () => {
      throw Object.assign(new Error(code), { code });
    };
    expect(
      await codeOf(submitFeedback('bug', 'x', { writer: fail('firestore/permission-denied') })),
    ).toBe('permission_denied');
    expect(
      await codeOf(submitFeedback('bug', 'x', { writer: fail('firestore/unavailable') })),
    ).toBe('network_unavailable');
    expect(feedbackErrorFrom(new Error('boom')).code).toBe('unknown');
  });
});

describe('feedbackErrorMessage', () => {
  it('uses the Swift wording in the Clean voice', () => {
    expect(feedbackErrorMessage('message_empty', 'clean')).toBe('Enter a message before sending.');
    expect(feedbackErrorMessage('message_too_long', 'clean')).toBe(
      'Message is too long. Please shorten it and try again.',
    );
    expect(feedbackErrorMessage('network_unavailable', 'clean')).toBe(
      "Couldn't send your report. Check your connection and try again, or email aethergateapp@gmail.com.",
    );
    expect(feedbackErrorMessage('permission_denied', 'clean')).toBe(
      feedbackErrorMessage('unknown', 'clean'),
    );
  });

  it('roasts only the fixable mistakes in the Spicy voice', () => {
    expect(feedbackErrorMessage('message_empty', 'spicy')).toBe('Type something first.');
    expect(feedbackErrorMessage('message_too_long', 'spicy')).toBe("That's a novel. Trim it.");
    expect(feedbackErrorMessage('network_unavailable', 'spicy')).toBe(
      feedbackErrorMessage('network_unavailable', 'clean'),
    );
  });
});
