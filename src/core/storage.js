import { detectBrowserLang } from '../i18n/i18n.js';
import { DEFAULT_TIMER_CONFIG, normalizeMode, normalizeTimerConfig } from './timer-engine.js';

export const PREFS_STORAGE_KEY = 'kairo_prefs_v1';
export const ACTIVE_SESSION_KEY = 'kairo_active_session_v1';
export const NOTES_STORAGE_KEY = 'kairo_notes_v1';
export const TASKS_STORAGE_KEY = 'kairo_tasks_v1';

export const VALID_THEMES = [
  'amoled',
  'bento',
  'sunset',
  'cyber',
  'matcha',
  'nordic',
  'lofi',
  'ocean',
];

export const VALID_CLOCK_STYLES = ['flip', 'minimal', 'ring'];
export const VALID_AUDIO_TRACKS = ['none', 'brown', 'rain'];

export const DEFAULT_TAGS = [
  { id: 'study', name: 'Study', color: '#e86f3a', isDefault: true },
  { id: 'exams', name: 'Exams', color: '#2563eb', isDefault: true },
  { id: 'reading', name: 'Reading', color: '#10b981', isDefault: true },
  { id: 'coding', name: 'Coding', color: '#8b5cf6', isDefault: true },
  { id: 'work', name: 'Work', color: '#f59e0b', isDefault: true },
];

export function createDefaultPrefs() {
  return {
    lang: detectBrowserLang(),
    theme: 'bento',
    clockStyle: 'flip',
    useCustomBg: false,
    activeBgId: null,
    bgBlur: 6,
    bgDim: 45,
    wakeLockEnabled: false,
    ritualEnabled: false,
    ritualDurationSec: 10,
    ritualPhrase: '',
    audioTrack: 'none',
    audioVolume: 0.45,
    audioMuted: false,
    chimeEnabled: true,
    flipSoundEnabled: false,
    clockFormat: '24h',
    hideSeconds: false,
    oledShiftEnabled: false,
    sidePanelPinned: true,
    zenModeEnabled: true,
    gamifiedSceneEnabled: true,
    gamifiedSceneSize: 'wide',
    rpgSystemEnabled: false,
    dailyGoalEnabled: true,
    dailyGoalMin: 120,
    mode: 'pomodoro',
    activeTagId: 'study',
    timerConfig: { ...DEFAULT_TIMER_CONFIG },
    tags: DEFAULT_TAGS.map((t) => ({ ...t })),
  };
}

export function normalizeTag(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 32) : null;
  if (!id || !name) return null;
  const color = /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : '#e86f3a';
  return {
    id,
    name,
    color,
    isDefault: Boolean(raw.isDefault),
  };
}

export function normalizePrefs(raw) {
  const defaults = createDefaultPrefs();
  if (!raw || typeof raw !== 'object') return defaults;

  const tags = Array.isArray(raw.tags)
    ? raw.tags.map(normalizeTag).filter(Boolean)
    : [];
  const finalTags = tags.length > 0 ? tags : defaults.tags;

  const activeTagId = finalTags.some((t) => t.id === raw.activeTagId)
    ? raw.activeTagId
    : finalTags[0].id;

  const numClamp = (v, min, max, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  return {
    lang: raw.lang === 'es' || raw.lang === 'en' ? raw.lang : defaults.lang,
    theme: VALID_THEMES.includes(raw.theme) ? raw.theme : defaults.theme,
    clockStyle: VALID_CLOCK_STYLES.includes(raw.clockStyle) ? raw.clockStyle : defaults.clockStyle,
    useCustomBg: Boolean(raw.useCustomBg),
    activeBgId: typeof raw.activeBgId === 'string' ? raw.activeBgId : null,
    bgBlur: Math.round(numClamp(raw.bgBlur, 0, 24, defaults.bgBlur)),
    bgDim: Math.round(numClamp(raw.bgDim, 0, 85, defaults.bgDim)),
    wakeLockEnabled: Boolean(raw.wakeLockEnabled),
    ritualEnabled: Boolean(raw.ritualEnabled),
    ritualDurationSec: Math.round(numClamp(raw.ritualDurationSec, 3, 60, defaults.ritualDurationSec)),
    ritualPhrase: typeof raw.ritualPhrase === 'string' ? raw.ritualPhrase.slice(0, 140) : '',
    audioTrack: VALID_AUDIO_TRACKS.includes(raw.audioTrack) ? raw.audioTrack : defaults.audioTrack,
    audioVolume: Number(numClamp(raw.audioVolume, 0, 1, defaults.audioVolume).toFixed(2)),
    audioMuted: Boolean(raw.audioMuted),
    chimeEnabled: raw.chimeEnabled === undefined ? defaults.chimeEnabled : Boolean(raw.chimeEnabled),
    flipSoundEnabled: Boolean(raw.flipSoundEnabled),
    clockFormat: raw.clockFormat === '12h' ? '12h' : '24h',
    hideSeconds: Boolean(raw.hideSeconds),
    oledShiftEnabled: Boolean(raw.oledShiftEnabled),
    sidePanelPinned: raw.sidePanelPinned === undefined ? defaults.sidePanelPinned : Boolean(raw.sidePanelPinned),
    zenModeEnabled: raw.zenModeEnabled === undefined ? defaults.zenModeEnabled : Boolean(raw.zenModeEnabled),
    gamifiedSceneEnabled: raw.gamifiedSceneEnabled === undefined ? defaults.gamifiedSceneEnabled : Boolean(raw.gamifiedSceneEnabled),
    gamifiedSceneSize: raw.gamifiedSceneSize === 'compact' ? 'compact' : 'wide',
    rpgSystemEnabled: Boolean(raw.rpgSystemEnabled),
    dailyGoalEnabled: raw.dailyGoalEnabled === undefined ? defaults.dailyGoalEnabled : Boolean(raw.dailyGoalEnabled),
    dailyGoalMin: Math.round(numClamp(raw.dailyGoalMin, 15, 720, defaults.dailyGoalMin)),
    mode: normalizeMode(raw.mode),
    activeTagId,
    timerConfig: normalizeTimerConfig(raw.timerConfig || defaults.timerConfig),
    tags: finalTags,
  };
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return createDefaultPrefs();
    return normalizePrefs(JSON.parse(raw));
  } catch {
    return createDefaultPrefs();
  }
}

export function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadActiveSession() {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveActiveSession(state) {
  try {
    if (!state || state.status === 'idle') {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

export function loadNotes() {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    return typeof raw === 'string' ? raw : '';
  } catch {
    return '';
  }
}

export function saveNotes(text) {
  try {
    localStorage.setItem(NOTES_STORAGE_KEY, typeof text === 'string' ? text : '');
  } catch {
    // Ignore storage quota errors
  }
}

export function normalizeTasks(rawList) {
  if (!Array.isArray(rawList)) return [];
  let hasFocus = false;
  const out = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
    const text = typeof item.text === 'string' && item.text.trim() ? item.text.trim().slice(0, 120) : null;
    if (!id || !text) continue;
    const done = Boolean(item.done);
    const isFocused = Boolean(item.isFocused) && !hasFocus;
    if (isFocused) hasFocus = true;
    const difficulty = item.difficulty === 'easy' || item.difficulty === 'hard' ? item.difficulty : 'medium';
    const xpClaimed = Boolean(item.xpClaimed);
    out.push({ id, text, done, isFocused, difficulty, xpClaimed });
  }
  return out;
}

export function loadTasks() {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeTasks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveTasks(tasks) {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(normalizeTasks(tasks)));
  } catch {
    // Ignore storage quota errors
  }
}

export function resolveTagDisplayName(tag, t) {
  if (!tag) return '';
  if (tag.isDefault) {
    const key = `tag.default.${tag.id}`;
    const translated = t(key);
    if (translated !== key) return translated;
  }
  return tag.name;
}
