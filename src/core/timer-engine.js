export const DEFAULT_TIMER_CONFIG = {
  pomodoroFocusMin: 25,
  pomodoroShortBreakMin: 5,
  pomodoroLongBreakMin: 15,
  pomodoroCyclesBeforeLong: 4,
  countdownHours: 0,
  countdownMinutes: 45,
};

export function clampInt(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function normalizeTimerConfig(partial = {}) {
  const merged = { ...DEFAULT_TIMER_CONFIG, ...partial };
  const pomodoroFocusMin = clampInt(merged.pomodoroFocusMin, 1, 180, DEFAULT_TIMER_CONFIG.pomodoroFocusMin);
  const pomodoroShortBreakMin = clampInt(merged.pomodoroShortBreakMin, 1, 60, DEFAULT_TIMER_CONFIG.pomodoroShortBreakMin);
  const pomodoroLongBreakMin = clampInt(merged.pomodoroLongBreakMin, 1, 90, DEFAULT_TIMER_CONFIG.pomodoroLongBreakMin);
  const pomodoroCyclesBeforeLong = clampInt(merged.pomodoroCyclesBeforeLong, 1, 12, DEFAULT_TIMER_CONFIG.pomodoroCyclesBeforeLong);

  let rawHours = clampInt(merged.countdownHours, 0, 12, DEFAULT_TIMER_CONFIG.countdownHours);
  let rawMinutes = clampInt(merged.countdownMinutes, 0, 720, DEFAULT_TIMER_CONFIG.countdownMinutes);
  const totalCountdownMin = clampInt(rawHours * 60 + rawMinutes, 1, 720, 45);
  const countdownHours = Math.floor(totalCountdownMin / 60);
  const countdownMinutes = totalCountdownMin % 60;

  return {
    pomodoroFocusMin,
    pomodoroShortBreakMin,
    pomodoroLongBreakMin,
    pomodoroCyclesBeforeLong,
    countdownHours,
    countdownMinutes,
  };
}

export function computeTargetMs(mode, pomodoroPhase, config) {
  if (mode === 'pomodoro') {
    if (pomodoroPhase === 'shortBreak') return config.pomodoroShortBreakMin * 60_000;
    if (pomodoroPhase === 'longBreak') return config.pomodoroLongBreakMin * 60_000;
    return config.pomodoroFocusMin * 60_000;
  }
  if (mode === 'countdown') {
    return (config.countdownHours * 60 + config.countdownMinutes) * 60_000;
  }
  return 0;
}

export function localDateKey(timestampMs = Date.now()) {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateSessionId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `kairo-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeMode(mode) {
  if (mode === 'countdown' || mode === 'flowtime' || mode === 'clock') return mode;
  return 'pomodoro';
}

export function createInitialState(config = DEFAULT_TIMER_CONFIG, tagId = 'study', mode = 'pomodoro') {
  const normalized = normalizeTimerConfig(config);
  const safeMode = normalizeMode(mode);
  return {
    status: 'idle',
    mode: safeMode,
    pomodoroPhase: 'focus',
    pomodoroCycle: 1,
    sessionId: null,
    sessionStartedAt: null,
    segmentStartedAt: null,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    breakCount: 0,
    targetDurationMs: computeTargetMs(safeMode, 'focus', normalized),
    tagId: tagId || 'study',
    config: normalized,
  };
}

export function setMode(state, mode) {
  const safeMode = normalizeMode(mode);
  const pomodoroPhase = safeMode === 'pomodoro' ? 'focus' : state.pomodoroPhase;
  return {
    ...state,
    status: 'idle',
    mode: safeMode,
    pomodoroPhase,
    sessionId: null,
    sessionStartedAt: null,
    segmentStartedAt: null,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    breakCount: 0,
    targetDurationMs: computeTargetMs(safeMode, pomodoroPhase, state.config),
  };
}

export function setPomodoroPhase(state, phase) {
  const safePhase = phase === 'shortBreak' || phase === 'longBreak' ? phase : 'focus';
  return {
    ...state,
    status: 'idle',
    mode: 'pomodoro',
    pomodoroPhase: safePhase,
    sessionId: null,
    sessionStartedAt: null,
    segmentStartedAt: null,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    breakCount: 0,
    targetDurationMs: computeTargetMs('pomodoro', safePhase, state.config),
  };
}

export function updateConfig(state, partialConfig) {
  const config = normalizeTimerConfig({ ...state.config, ...partialConfig });
  const targetDurationMs =
    state.status === 'idle'
      ? computeTargetMs(state.mode, state.pomodoroPhase, config)
      : state.targetDurationMs;
  return {
    ...state,
    config,
    pomodoroCycle: Math.min(state.pomodoroCycle, config.pomodoroCyclesBeforeLong),
    targetDurationMs,
  };
}

export function startSession(state, now = Date.now()) {
  const targetDurationMs = computeTargetMs(state.mode, state.pomodoroPhase, state.config);
  return {
    ...state,
    status: 'running',
    sessionId: generateSessionId(),
    sessionStartedAt: now,
    segmentStartedAt: now,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    breakCount: 0,
    targetDurationMs,
  };
}

export function takeBreak(state, now = Date.now()) {
  if (state.status !== 'running') return state;
  const elapsed = Math.max(0, now - (state.segmentStartedAt ?? now));
  return {
    ...state,
    status: 'break',
    accumulatedFocusMs: state.accumulatedFocusMs + elapsed,
    segmentStartedAt: now,
    breakCount: state.breakCount + 1,
  };
}

export function resumeFocus(state, now = Date.now()) {
  if (state.status !== 'break') return state;
  const breakElapsed = Math.max(0, now - (state.segmentStartedAt ?? now));
  return {
    ...state,
    status: 'running',
    accumulatedBreakMs: state.accumulatedBreakMs + breakElapsed,
    segmentStartedAt: now,
  };
}

export function formatClockParts(displayMs, mode) {
  const clampedMs = Math.max(0, displayMs);
  const totalSeconds = mode === 'flowtime'
    ? Math.floor(clampedMs / 1000)
    : Math.ceil(clampedMs / 1000);

  const hoursNum = Math.floor(totalSeconds / 3600);
  const minutesNum = Math.floor((totalSeconds % 3600) / 60);
  const secondsNum = totalSeconds % 60;

  const showHours = hoursNum > 0;
  const hours = String(hoursNum).padStart(2, '0');
  const minutes = String(minutesNum).padStart(2, '0');
  const seconds = String(secondsNum).padStart(2, '0');
  const clockText = showHours ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
  const clockTextNoSec = showHours ? `${hours}:${minutes}` : `${minutes}m`;

  return { hours, minutes, seconds, showHours, clockText, clockTextNoSec, totalSeconds };
}

export function computeClockModeSnapshot(now = Date.now(), { format = '24h', lang = 'en' } = {}) {
  const d = new Date(now);
  const rawHours = d.getHours();
  const mins = d.getMinutes();
  const secs = d.getSeconds();

  const is12h = format === '12h';
  const displayHour = is12h ? (rawHours % 12 || 12) : rawHours;
  const ampm = is12h ? (rawHours >= 12 ? 'PM' : 'AM') : '';

  const hours = String(displayHour).padStart(2, '0');
  const minutes = String(mins).padStart(2, '0');
  const seconds = String(secs).padStart(2, '0');

  let dateText = '';
  try {
    const locale = lang === 'es' ? 'es-ES' : 'en-US';
    const rawDate = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
    dateText = rawDate ? rawDate.charAt(0).toUpperCase() + rawDate.slice(1) : '';
  } catch {
    dateText = localDateKey(now);
  }

  return {
    displayMs: 0,
    progress: secs / 60,
    liveFocusMs: 0,
    liveBreakMs: 0,
    currentBreakMs: 0,
    isOvertimeComplete: false,
    ampm,
    dateText,
    formatted: {
      hours,
      minutes,
      seconds,
      showHours: true,
      clockText: `${hours}:${minutes}:${seconds}`,
      clockTextNoSec: `${hours}:${minutes}`,
      totalSeconds: rawHours * 3600 + mins * 60 + secs,
    },
  };
}

export function computeSnapshot(state, now = Date.now()) {
  let liveFocusMs = state.accumulatedFocusMs;
  let currentBreakMs = 0;

  if (state.status === 'running' && state.segmentStartedAt != null) {
    liveFocusMs += Math.max(0, now - state.segmentStartedAt);
  } else if (state.status === 'break' && state.segmentStartedAt != null) {
    currentBreakMs = Math.max(0, now - state.segmentStartedAt);
  }

  const liveBreakMs = state.accumulatedBreakMs + currentBreakMs;
  let displayMs = 0;
  let progress = 0;
  let isOvertimeComplete = false;

  if (state.mode === 'flowtime') {
    displayMs = liveFocusMs;
    progress = (liveFocusMs % 60_000) / 60_000;
  } else {
    if (state.status === 'idle') {
      displayMs = state.targetDurationMs;
      progress = 0;
    } else {
      displayMs = Math.max(0, state.targetDurationMs - liveFocusMs);
      progress = state.targetDurationMs > 0
        ? Math.min(1, liveFocusMs / state.targetDurationMs)
        : 0;
      if (state.status === 'running' && displayMs === 0 && state.targetDurationMs > 0) {
        isOvertimeComplete = true;
      }
    }
  }

  return {
    displayMs,
    progress,
    liveFocusMs,
    liveBreakMs,
    currentBreakMs,
    isOvertimeComplete,
    ampm: '',
    dateText: '',
    formatted: formatClockParts(displayMs, state.mode),
  };
}

export function discardSession(state) {
  return {
    ...state,
    status: 'idle',
    sessionId: null,
    sessionStartedAt: null,
    segmentStartedAt: null,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    breakCount: 0,
    targetDurationMs: computeTargetMs(state.mode, state.pomodoroPhase, state.config),
  };
}

export function completeOrFinishSession(
  state,
  now = Date.now(),
  { tagSnapshot = null, discardIfUnderMs = 5000, naturalCompletion = false } = {}
) {
  if (state.status === 'idle') {
    return { nextState: state, completedRecord: null, completionKind: 'discarded' };
  }

  const snap = computeSnapshot(state, now);
  const rawFocusMs = snap.liveFocusMs;
  const finalBreakMs = snap.liveBreakMs;

  // Scheduled Pomodoro break completion -> return to Focus without saving a focus record
  if (state.mode === 'pomodoro' && state.pomodoroPhase !== 'focus') {
    const wasLong = state.pomodoroPhase === 'longBreak';
    const nextCycle = wasLong
      ? 1
      : state.pomodoroCycle >= state.config.pomodoroCyclesBeforeLong
        ? 1
        : state.pomodoroCycle + 1;

    const nextState = {
      ...state,
      status: 'idle',
      pomodoroPhase: 'focus',
      pomodoroCycle: nextCycle,
      sessionId: null,
      sessionStartedAt: null,
      segmentStartedAt: null,
      accumulatedFocusMs: 0,
      accumulatedBreakMs: 0,
      breakCount: 0,
      targetDurationMs: computeTargetMs('pomodoro', 'focus', state.config),
    };
    return { nextState, completedRecord: null, completionKind: 'pomodoroBreak' };
  }

  const isTargetBased = state.mode === 'pomodoro' || state.mode === 'countdown';
  const reachedTarget = isTargetBased && state.targetDurationMs > 0 && rawFocusMs >= state.targetDurationMs;
  const recordedFocusMs = (isTargetBased && (naturalCompletion || reachedTarget))
    ? Math.min(rawFocusMs, state.targetDurationMs)
    : rawFocusMs;

  if (!naturalCompletion && recordedFocusMs < discardIfUnderMs) {
    return {
      nextState: discardSession(state),
      completedRecord: null,
      completionKind: 'discarded',
    };
  }

  const startedAt = state.sessionStartedAt ?? Math.max(0, now - recordedFocusMs - finalBreakMs);
  const completedRecord = {
    id: state.sessionId || generateSessionId(),
    mode: state.mode,
    tagId: state.tagId,
    tagName: tagSnapshot?.name || state.tagId,
    tagColor: tagSnapshot?.color || '#e86f3a',
    startedAt,
    endedAt: now,
    dateKey: localDateKey(startedAt),
    focusMs: Math.round(recordedFocusMs),
    breakMs: Math.round(finalBreakMs),
    breakCount: state.breakCount,
    completedTarget: Boolean(naturalCompletion || reachedTarget),
  };

  let nextPhase = state.pomodoroPhase;
  let nextCycle = state.pomodoroCycle;

  if (state.mode === 'pomodoro') {
    if (naturalCompletion) {
      nextPhase = state.pomodoroCycle >= state.config.pomodoroCyclesBeforeLong
        ? 'longBreak'
        : 'shortBreak';
    } else {
      nextPhase = 'focus';
    }
  }

  const nextState = {
    ...state,
    status: 'idle',
    pomodoroPhase: nextPhase,
    pomodoroCycle: nextCycle,
    sessionId: null,
    sessionStartedAt: null,
    segmentStartedAt: null,
    accumulatedFocusMs: 0,
    accumulatedBreakMs: 0,
    breakCount: 0,
    targetDurationMs: computeTargetMs(state.mode, nextPhase, state.config),
  };

  return { nextState, completedRecord, completionKind: 'focus' };
}

export function hydrateRestoredState(savedState, fallbackConfig, fallbackTagId) {
  if (!savedState || typeof savedState !== 'object') {
    return createInitialState(fallbackConfig, fallbackTagId);
  }
  const config = normalizeTimerConfig(savedState.config || fallbackConfig);
  const mode = normalizeMode(savedState.mode);
  const pomodoroPhase =
    savedState.pomodoroPhase === 'shortBreak' || savedState.pomodoroPhase === 'longBreak'
      ? savedState.pomodoroPhase
      : 'focus';
  const status =
    savedState.status === 'running' || savedState.status === 'break'
      ? savedState.status
      : 'idle';

  return {
    status,
    mode,
    pomodoroPhase,
    pomodoroCycle: clampInt(savedState.pomodoroCycle, 1, 12, 1),
    sessionId: typeof savedState.sessionId === 'string' ? savedState.sessionId : null,
    sessionStartedAt: Number.isFinite(savedState.sessionStartedAt) ? savedState.sessionStartedAt : null,
    segmentStartedAt: Number.isFinite(savedState.segmentStartedAt) ? savedState.segmentStartedAt : null,
    accumulatedFocusMs: Math.max(0, Number(savedState.accumulatedFocusMs) || 0),
    accumulatedBreakMs: Math.max(0, Number(savedState.accumulatedBreakMs) || 0),
    breakCount: Math.max(0, Number(savedState.breakCount) || 0),
    targetDurationMs: Number.isFinite(savedState.targetDurationMs) && savedState.targetDurationMs >= 0
      ? savedState.targetDurationMs
      : computeTargetMs(mode, pomodoroPhase, config),
    tagId: typeof savedState.tagId === 'string' && savedState.tagId ? savedState.tagId : fallbackTagId,
    config,
  };
}

export function splitSessionAcrossMidnight(record) {
  if (!record || typeof record !== 'object') return [];
  const start = Number(record.startedAt);
  const end = Number(record.endedAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return [record];
  }
  if (localDateKey(start) === localDateKey(end)) {
    return [record];
  }

  const spans = [];
  let cursor = start;
  while (cursor < end) {
    const d = new Date(cursor);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
    const sliceEnd = Math.min(end, nextMidnight);
    spans.push({ start: cursor, end: sliceEnd, dateKey: localDateKey(cursor) });
    if (sliceEnd >= end) break;
    cursor = sliceEnd;
  }

  if (spans.length <= 1) return [record];

  const totalSpan = Math.max(1, end - start);
  const totalFocus = Math.max(0, Math.round(Number(record.focusMs) || 0));
  const totalBreak = Math.max(0, Math.round(Number(record.breakMs) || 0));

  let remFocus = totalFocus;
  let remBreak = totalBreak;

  return spans.map((sp, idx) => {
    const isLast = idx === spans.length - 1;
    const ratio = (sp.end - sp.start) / totalSpan;
    const focusMs = isLast ? remFocus : Math.min(remFocus, Math.round(totalFocus * ratio));
    const breakMs = isLast ? remBreak : Math.min(remBreak, Math.round(totalBreak * ratio));
    remFocus -= focusMs;
    remBreak -= breakMs;

    return {
      ...record,
      id: idx === 0 ? record.id : `${record.id}-d${idx}`,
      startedAt: sp.start,
      endedAt: sp.end,
      dateKey: sp.dateKey,
      focusMs,
      breakMs,
      breakCount: idx === 0 ? (record.breakCount || 0) : 0,
    };
  });
}
