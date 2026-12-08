import { normalizeMode, normalizeTimerConfig } from './timer-engine.js';
import { VALID_AUDIO_TRACKS } from './storage.js';

export const PRESETS_STORAGE_KEY = 'kairo_presets_v1';
export const MAX_PRESETS = 5;

export function normalizePreset(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 36) : null;
  if (!id || !name) return null;

  const mode = normalizeMode(raw.mode === 'clock' ? 'pomodoro' : raw.mode);
  return {
    id,
    name,
    mode,
    timerConfig: normalizeTimerConfig(raw.timerConfig || {}),
    tagId: typeof raw.tagId === 'string' && raw.tagId ? raw.tagId : 'study',
    speciesId: typeof raw.speciesId === 'string' && raw.speciesId ? raw.speciesId : 'bonsai',
    audioTrack: VALID_AUDIO_TRACKS.includes(raw.audioTrack) ? raw.audioTrack : 'none',
  };
}

export function normalizePresets(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const p = normalizePreset(item);
    if (!p || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
    if (out.length >= MAX_PRESETS) break;
  }
  return out;
}

export function loadPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    if (!raw) return [];
    return normalizePresets(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function savePresets(presets) {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(normalizePresets(presets)));
  } catch {
    // Ignore storage quota errors
  }
}

export function addPreset(presets, preset) {
  const normalized = normalizePreset(preset);
  if (!normalized) return { ok: false, reason: 'INVALID', presets };
  if (presets.length >= MAX_PRESETS) {
    return { ok: false, reason: 'LIMIT_REACHED', presets };
  }
  const next = [...presets, normalized];
  return { ok: true, presets: next };
}

export function removePreset(presets, id) {
  return presets.filter((p) => p.id !== id);
}
