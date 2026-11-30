/**
 * The app's two voices. Spicy (the default) pokes fun at the player; Clean is the polite
 * opt-in (Settings > General > Clean voice). Approved line by line in the "two voices" text audit.
 *
 * Only lines that differ between voices live here. Buttons, screen titles, setting names,
 * rule facts and screen-reader-only text (labels, hints, toggle hints) are the same in both voices
 * and stay in their screens.
 * Spicy lines stay about as short as their Clean lines (at most a few characters longer); the
 * home tagline is the one approved exception.
 */

export type Voice = 'clean' | 'spicy';

export const DEFAULT_VOICE: Voice = 'spicy';

/** The voice for the Clean voice setting. */
export function voiceFor(cleanVoice: boolean): Voice {
  return cleanVoice ? 'clean' : 'spicy';
}

type Line = Readonly<Record<Voice, string>>;

const line = (clean: string, spicy: string): Line => ({ clean, spicy });

export const VOICE_LINES = {
  // Home
  homeTagline: line(
    'Simple life tracking for Commander. Big numbers, no clutter.',
    "Simple life tracking for Commander. You'll still lose, but now with accurate numbers.",
  ),
  homeResumeSubtitle: line('Continue from your past game session', 'Resume your losing streak.'),
  homeNewGameSubtitle: line(
    'Set up seats, or quickstart from a pod.',
    'Fresh start, same mistakes.',
  ),
  homeSettingsSubtitle: line(
    'Adjust app preferences and managers.',
    "Tweak things. Won't fix your deck.",
  ),

  // Play table: seats
  toxicWarning: line('If this reaches 10+, you die!', "10+ and you're compost."),
  commanderReceivedWarning: line(
    'If any of these reach 21+, you die!',
    "Any hit 21+? You're dead.",
  ),
  commanderDealtCaption: line(
    'What you’ve dealt to each opponent.',
    "Your damage. Don't get excited.",
  ),

  // Play table: overlays
  victorySaved: line('Saved to match history', 'Saved. Stay humble.'),
  victoryDismiss: line('Tap anywhere to continue', 'Tap anywhere to stop gloating'),
  paceDismiss: line('Double-tap anywhere to dismiss', "Double-tap to pretend you're thinking"),
  timerDismiss: line('Tap anywhere to stop', 'Tap anywhere. Panic over.'),

  // Play table: center menu subtitles
  menuReturnHome: line('Go back to the opening screen', 'Run away home'),
  menuRestart: line(
    'Start a fresh game with current players and setup',
    'Same table, new chance to blow it',
  ),
  menuNewGame: line('Launch a new game with new players', 'New players. Maybe easier ones.'),
  menuLifeLog: line('Recent life changes in this game', 'Every hit you took'),
  menuSettings: line('Customize the app to fit your game', "Your luck isn't in here"),

  // Play table: popups
  whoWonBody: line(
    'This game isn’t over yet. Pick the winner or call it a draw to save it to Game History.',
    'Bailing early? Pick a winner or call a draw to save it.',
  ),
  lifeLogEmpty: line(
    'No life changes yet. They show here as you play, newest first.',
    'No hits yet. Give it a minute.',
  ),
  lifeLogFooter: line(
    'Only this game, kept on this phone. Quick taps on one seat show as one line.',
    'This game only, on this phone. Panic taps merge into one line.',
  ),
  wheelEmpty: line('No shortcuts enabled', 'No shortcuts. Bold.'),

  // New game setup
  quickstartSubtitle: line('Skip setup and start with a saved pod.', 'Same pod, same beatings.'),
  configureDivider: line('Or configure seats', 'Or do it the long way'),
  tableLayoutSubtitle: line(
    'Choose the table geometry for this player count.',
    "Seating won't save you.",
  ),
  startingLifePrompt: line('Choose any starting life for this game.', "More life won't help."),

  // Table layouts
  layoutClassic: line('Balanced rows for table play', 'Balanced rows. The safe pick.'),
  layoutSplitBands: line('Rows grouped into wider bands', 'Wider bands, more elbow room'),
  layoutFocusCenter: line('Center-focused arrangement', 'Middle seat. Probably the threat.'),
  layoutOnePlusMany: line('One anchor seat plus grouped seats', 'One against everyone. Relatable.'),
  layoutEdhrec: line('Top anchor with split rows below', 'One on top, the rest plotting'),

  // Pods and players
  selectPodEmpty: line(
    'No pods yet. Create one to start games with the same people in a tap.',
    'No pods yet. Lose to the same people in one tap.',
  ),
  deletePodBody: line(
    'Games already played stay in Game History.',
    'Games stay in history. So do grudges.',
  ),
  podTooSmall: line(
    'That pod needs at least two people with seats assigned.',
    "Needs two seated players. Solo doesn't count.",
  ),
  podMissing: line('That pod no longer exists.', 'That pod got wrathed.'),
  pickerEmptyTitle: line('No saved players', 'No saved players. Yet.'),
  pickerEmptyBody: line(
    'Tap + to add someone, then choose them from the list.',
    'Tap + to add someone. Imaginary friends count.',
  ),

  // Settings list subtitles
  settingsGeneral: line(
    'Distraction-free mode, auto-death, and burst size.',
    'Auto-death and other ways to lose.',
  ),
  settingsPeople: line(
    'Your regulars, pods, and match stats.',
    "Your regulars and proof of who's better.",
  ),
  settingsHistory: line('Finished games and who won them.', 'Who won. Rarely you.'),
  settingsShortcuts: line(
    'Dice, timers, and the shortcut wheel.',
    'Dice, timers, and burger-menu chaos.',
  ),
  settingsQuips: line(
    'Lines for defeat, victory, and slow turns.',
    "What we yell when you're slow or dead.",
  ),
  settingsHelp: line('Gestures, setup, and hidden table tricks.', "Tricks you'll forget mid-game."),
  settingsFeedback: line(
    'Report a bug, share feedback, or request a feature. Sent directly to the team.',
    "Found a bug? Tell us. Losing isn't one.",
  ),

  // Settings > General
  cleanVoiceHint: line(
    "Polite text for all ages. Rules and buttons don't change.",
    "Off, we roast you. On, we're polite.",
  ),
  generalFooter: line(
    'Commander 21+ and toxic 10+ always ask Did you Die? regardless of auto-death.',
    'Commander 21+ and toxic 10+ always ask Did you Die? Own it.',
  ),

  // People and Pods
  peopleFooter: line(
    'Editing a profile does not change games already in progress.',
    "Won't change a game in progress. Nice try.",
  ),
  podManagerEmpty: line(
    'No pods yet. Tap + to save a group of players for Quickstart from Pod.',
    'No pods yet. Tap + to save your usual suspects.',
  ),
  thisIsMeHint: line(
    'To change who is you, turn this on for another player.',
    'Identity crisis? Turn this on for someone else.',
  ),
  statsFooter: line(
    'Stats build when you complete games with this player linked to a seat. Wins use last-player-standing rules.',
    "Stats from finished games. Last one standing wins. Numbers don't lie.",
  ),
  avgPlaceNote: line('(lower is better)', '(lower is better, sadly)'),
  deletePlayerBody: line(
    'Their recorded games stay in Game History. Pods with this player get an empty seat.',
    'Games stay in history. Their pod seat goes empty. Harsh.',
  ),

  // Game History
  historyEmptyBody: line(
    'Finished games appear here after someone wins the table.',
    'Someone has to win first.',
  ),
  matchMissing: line('This game is no longer saved.', 'Gone. Probably for the best.'),

  // Quips
  defeatPoolFooter: line(
    'Shown when a player is eliminated.',
    'Shown when someone dies. Usually you.',
  ),
  pacePoolFooter: line(
    'Shown full-screen after no life, commander, or toxic damage for the configured idle time.',
    'Shown when the table goes quiet.',
  ),
  goLastPoolFooter: line(
    'Shown on seats eliminated during the go-first roulette.',
    'Shown on seats the roulette knocks out.',
  ),
  victoryPoolFooter: line(
    'A random line appears under the winner’s name on the victory screen.',
    "Under the winner's name. Keeps egos in check.",
  ),

  // Help
  helpStartSubtitle: line('New table, pod quickstart, or resume.', 'Or resume your losing streak.'),
  helpTableSubtitle: line('Life, swipes, and the center menu.', 'Read before blaming the app.'),
  helpRulesSubtitle: line('When someone is actually eliminated.', "When you're actually dead."),
  helpReplaySubtitle: line(
    'Replay the seat swipe and hub shortcut hints on your next visit to the table.',
    'See the table hints again. No judgment.',
  ),
  helpStartResume: line(
    'picks up the game you left, exactly where it was.',
    'picks up right where you left off. Grudges included.',
  ),
  helpStartQuips: line(
    'edit defeat, pace, victory, and go-last lines in Settings > Quips.',
    'edit what we yell at you in Settings > Quips.',
  ),
  helpTableUnderline: line(
    "a life total of 6 or 9 gets a small line underneath so they aren't mixed up across the table.",
    '6 and 9 get underlined, so nobody "misreads" your life.',
  ),
  helpTableLifeLog: line(
    'the center menu lists recent life changes in this game (for example 34 → 29 (-5)), so a mistaken tap is easy to spot and fix.',
    'the center menu lists recent changes (34 → 29 (-5)), so fat-finger taps are easy to fix.',
  ),
  helpTableSwipeUp: line(
    'for a grid of seat options: profile, toxic counters, resign, and color.',
    'for seat options: profile, toxic, color, and resign (the dignified exit).',
  ),
  helpTableLongPress: line(
    'the center button for the shortcut wheel when enabled (Settings > Play shortcuts: dice, pace, rematch, countdown, go first). The wheel also shows how long this game has run.',
    'the center button for the shortcut wheel when enabled (Settings > Play shortcuts: dice, pace, rematch, countdown, go first). The wheel also shows how long this game has dragged on.',
  ),
  helpRulesLifeAtZero: line(
    'defeat happens immediately if auto-death is on (Settings > General). Otherwise, tap Did you Die? on that seat. A random defeat quip may appear (Settings > Quips).',
    'defeat happens immediately if auto-death is on (Settings > General). Otherwise, tap Did you Die? and own it. A random defeat quip may appear (Settings > Quips).',
  ),

  // Bug / Feedback
  bugPlaceholder: line(
    'What happened? Steps to reproduce help us fix it faster.',
    'What broke? Steps help. "It just did" doesn\'t.',
  ),
  feedbackPlaceholder: line(
    "Tell us what you think, what's working well or could be better.",
    "What you love, hate, and won't admit at the table.",
  ),
  featurePlaceholder: line(
    "Describe the feature you'd like to see in AetherGate.",
    "What should we build? It can't make you win.",
  ),
  feedbackSentBody: line('We received your report.', 'Free QA, appreciated.'),
  feedbackEmpty: line('Enter a message before sending.', 'Type something first.'),
  feedbackTooLong: line(
    'Message is too long. Please shorten it and try again.',
    "That's a novel. Trim it.",
  ),
} as const satisfies Record<string, Line>;

export type VoiceLineKey = keyof typeof VOICE_LINES;

/** Every line in one voice, by key. */
export type VoiceText = Readonly<Record<VoiceLineKey, string>>;

function buildText(voice: Voice): VoiceText {
  const out = {} as Record<VoiceLineKey, string>;
  for (const key of Object.keys(VOICE_LINES) as VoiceLineKey[]) out[key] = VOICE_LINES[key][voice];
  return out;
}

const TEXT: Readonly<Record<Voice, VoiceText>> = {
  clean: buildText('clean'),
  spicy: buildText('spicy'),
};

/** The app text for a voice. The same object every call, so it is safe to use in render. */
export function voiceText(voice: Voice): VoiceText {
  return TEXT[voice];
}
