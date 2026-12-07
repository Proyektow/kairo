import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialState,
  setMode,
  setPomodoroPhase,
  updateConfig,
  startSession,
  takeBreak,
  resumeFocus,
  computeSnapshot,
  completeOrFinishSession,
  localDateKey,
  hydrateRestoredState,
} from '../src/core/timer-engine.js';

describe('Timer Engine — Anti-Freeze & Core Modes', () => {
  it('calculates remaining time accurately across large background Date.now() sleep jumps', () => {
    let state = createInitialState({ pomodoroFocusMin: 25 }, 'study', 'pomodoro');
    const t0 = 1_700_000_000_000;
    state = startSession(state, t0);

    // Jump forward 10 minutes + 5 seconds (simulates tab frozen / mobile screen locked)
    const tSleep = t0 + (10 * 60 + 5) * 1000;
    const snap = computeSnapshot(state, tSleep);
    assert.equal(snap.liveFocusMs, 605_000);
    assert.equal(snap.displayMs, 25 * 60_000 - 605_000);
    assert.equal(snap.formatted.clockText, '14:55');
    assert.equal(snap.isOvertimeComplete, false);
  });

  it('caps recorded focusMs at targetDurationMs when sleep overshoots a Countdown or Pomodoro', () => {
    let state = createInitialState({ countdownHours: 0, countdownMinutes: 10 }, 'coding', 'countdown');
    const t0 = 1_700_000_000_000;
    state = startSession(state, t0);

    // User sleeps 30 minutes past a 10-minute countdown
    const tOvershoot = t0 + 30 * 60_000;
    const snap = computeSnapshot(state, tOvershoot);
    assert.equal(snap.displayMs, 0);
    assert.equal(snap.isOvertimeComplete, true);

    const { completedRecord, nextState, completionKind } = completeOrFinishSession(state, tOvershoot, {
      naturalCompletion: true,
      tagSnapshot: { id: 'coding', name: 'Coding', color: '#8b5cf6' },
    });

    assert.equal(completionKind, 'focus');
    assert.ok(completedRecord);
    assert.equal(completedRecord.focusMs, 10 * 60_000);
    assert.equal(completedRecord.completedTarget, true);
    assert.equal(nextState.status, 'idle');
  });

  it('supports unlimited breaks without losing session progress and tracks focus vs break separately', () => {
    let state = createInitialState({ pomodoroFocusMin: 30 }, 'exams', 'pomodoro');
    const t0 = 1_700_000_000_000;
    state = startSession(state, t0);

    // Focus 5m -> Break #1 (2m) -> Focus 10m -> Break #2 (3m) -> Focus 5m
    const t1 = t0 + 5 * 60_000;
    state = takeBreak(state, t1);
    assert.equal(state.status, 'break');
    assert.equal(state.breakCount, 1);

    const t2 = t1 + 2 * 60_000;
    const snapDuringBreak = computeSnapshot(state, t2);
    assert.equal(snapDuringBreak.liveFocusMs, 5 * 60_000);
    assert.equal(snapDuringBreak.liveBreakMs, 2 * 60_000);
    assert.equal(snapDuringBreak.formatted.clockText, '25:00'); // Frozen at 25:00 remaining!

    state = resumeFocus(state, t2);
    const t3 = t2 + 10 * 60_000;
    state = takeBreak(state, t3);
    assert.equal(state.breakCount, 2);

    const t4 = t3 + 3 * 60_000;
    state = resumeFocus(state, t4);

    const t5 = t4 + 5 * 60_000;
    const { completedRecord } = completeOrFinishSession(state, t5, {
      tagSnapshot: { id: 'exams', name: 'Exams', color: '#2563eb' },
    });

    assert.equal(completedRecord.focusMs, 20 * 60_000);
    assert.equal(completedRecord.breakMs, 5 * 60_000);
    assert.equal(completedRecord.breakCount, 2);
  });

  it('clamps countdown freely between 1 minute and 12 hours (720 minutes)', () => {
    let state = createInitialState({}, 'study', 'countdown');

    state = updateConfig(state, { countdownHours: 0, countdownMinutes: 0 });
    assert.equal(state.config.countdownHours, 0);
    assert.equal(state.config.countdownMinutes, 1);
    assert.equal(state.targetDurationMs, 60_000);

    state = updateConfig(state, { countdownHours: 15, countdownMinutes: 30 });
    assert.equal(state.config.countdownHours, 12);
    assert.equal(state.config.countdownMinutes, 0);
    assert.equal(state.targetDurationMs, 12 * 3600_000);
  });

  it('progresses Pomodoro cycles and does not save scheduled rest breaks as focus sessions', () => {
    let state = createInitialState(
      { pomodoroFocusMin: 50, pomodoroShortBreakMin: 10, pomodoroLongBreakMin: 20, pomodoroCyclesBeforeLong: 2 },
      'work',
      'pomodoro'
    );
    const t0 = 1_700_000_000_000;
    state = startSession(state, t0);
    let res = completeOrFinishSession(state, t0 + 50 * 60_000, { naturalCompletion: true });
    assert.equal(res.completionKind, 'focus');
    assert.equal(res.nextState.pomodoroPhase, 'shortBreak');
    assert.equal(res.nextState.pomodoroCycle, 1);

    // Run short break
    state = startSession(res.nextState, t0 + 51 * 60_000);
    res = completeOrFinishSession(state, t0 + 61 * 60_000, { naturalCompletion: true });
    assert.equal(res.completionKind, 'pomodoroBreak');
    assert.equal(res.completedRecord, null);
    assert.equal(res.nextState.pomodoroPhase, 'focus');
    assert.equal(res.nextState.pomodoroCycle, 2);

    // Cycle 2 focus completes -> longBreak
    state = startSession(res.nextState, t0 + 62 * 60_000);
    res = completeOrFinishSession(state, t0 + 112 * 60_000, { naturalCompletion: true });
    assert.equal(res.nextState.pomodoroPhase, 'longBreak');

    // Long break completes -> cycle resets to 1
    state = startSession(res.nextState, t0 + 113 * 60_000);
    res = completeOrFinishSession(state, t0 + 133 * 60_000, { naturalCompletion: true });
    assert.equal(res.nextState.pomodoroPhase, 'focus');
    assert.equal(res.nextState.pomodoroCycle, 1);
  });

  it('formats Flowtime ascending past 1 hour with HH:MM:SS', () => {
    let state = createInitialState({}, 'reading', 'flowtime');
    const t0 = 1_700_000_000_000;
    state = startSession(state, t0);

    const t1 = t0 + (3600 + 125) * 1000; // 01:02:05
    const snap = computeSnapshot(state, t1);
    assert.equal(snap.formatted.showHours, true);
    assert.equal(snap.formatted.clockText, '01:02:05');

    // Mode switch & restoration sanity
    const restored = hydrateRestoredState(state, state.config, 'reading');
    assert.equal(restored.status, 'running');
    assert.equal(restored.mode, 'flowtime');
    const reset = setMode(setPomodoroPhase(restored, 'shortBreak'), 'pomodoro');
    assert.equal(reset.status, 'idle');
  });

  it('formats localDateKey using local calendar fields', () => {
    const d = new Date(2026, 4, 7, 23, 55, 0); // May 7, 2026 local
    assert.equal(localDateKey(d.getTime()), '2026-05-07');
  });
});
