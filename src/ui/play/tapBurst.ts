/**
 * The small chip next to a seat's number that shows the running total of quick taps ("-7").
 * Ported from `PlayerSeat.swift` (`recordTapBurst`).
 *
 * Each tap adds to the total and shows the chip. 1.3 s after the last tap the chip hides,
 * but the total is kept for 5 more seconds so a quick resume continues the same burst.
 */

/** Idle time after the last tap before the chip hides. */
export const TAP_BURST_IDLE_MS = 1300;
/** After the chip hides, keep the total this long. */
export const TAP_BURST_GRACE_MS = 5000;

export type TapBurstState = { net: number; visible: boolean };

export type TapBurst = {
  record(delta: number): void;
  /** Clears the total and hides the chip right away (mode change, seat goes inactive). */
  cancel(): void;
  /** Stops timers (seat unmounts). */
  dispose(): void;
};

export function formatTapBurst(net: number): string {
  return net > 0 ? `+${net}` : `${net}`;
}

export function createTapBurst(onChange: (state: TapBurstState) => void): TapBurst {
  let net = 0;
  let visible = false;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let graceTimer: ReturnType<typeof setTimeout> | undefined;

  const emit = () => onChange({ net, visible });
  const clearTimers = () => {
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    if (graceTimer !== undefined) clearTimeout(graceTimer);
    hideTimer = undefined;
    graceTimer = undefined;
  };

  return {
    record(delta) {
      if (delta === 0) return;
      clearTimers();
      net += delta;
      visible = true;
      emit();
      hideTimer = setTimeout(() => {
        hideTimer = undefined;
        visible = false;
        emit();
        graceTimer = setTimeout(() => {
          graceTimer = undefined;
          net = 0;
          emit();
        }, TAP_BURST_GRACE_MS);
      }, TAP_BURST_IDLE_MS);
    },
    cancel() {
      clearTimers();
      if (net === 0 && !visible) return;
      net = 0;
      visible = false;
      emit();
    },
    dispose: clearTimers,
  };
}
