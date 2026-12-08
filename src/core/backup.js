import { normalizePrefs, normalizeTag, normalizeTasks } from './storage.js';
import { normalizeGamificationState } from './gamification.js';
import { normalizePresets } from './presets.js';
import { localDateKey } from './timer-engine.js';

export function buildBackupPayload({
  prefs,
  sessions,
  notes = '',
  tasks = [],
  gamification = null,
  presets = [],
}) {
  const { useCustomBg, activeBgId, ...portablePrefs } = prefs;
  return {
    app: 'kairo',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    preferences: portablePrefs,
    tags: Array.isArray(prefs.tags) ? prefs.tags : [],
    sessions: Array.isArray(sessions) ? sessions : [],
    notes: typeof notes === 'string' ? notes : '',
    tasks: normalizeTasks(tasks),
    gamification: gamification ? normalizeGamificationState(gamification) : null,
    presets: normalizePresets(presets),
  };
}

function isValidSession(raw) {
  if (!raw || typeof raw !== 'object') return false;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return false;
  if (!Number.isFinite(Number(raw.startedAt)) || !Number.isFinite(Number(raw.endedAt))) return false;
  if (!Number.isFinite(Number(raw.focusMs)) || Number(raw.focusMs) < 0) return false;
  if (raw.breakMs !== undefined && (!Number.isFinite(Number(raw.breakMs)) || Number(raw.breakMs) < 0)) {
    return false;
  }
  return true;
}

export function validateAndParseBackup(jsonText) {
  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, errorCode: 'INVALID_JSON' };
  }

  if (!parsed || typeof parsed !== 'object' || parsed.app !== 'kairo') {
    return { ok: false, errorCode: 'INVALID_SCHEMA' };
  }

  if (!Array.isArray(parsed.sessions)) {
    return { ok: false, errorCode: 'INVALID_SESSIONS' };
  }

  const validSessions = [];
  for (const raw of parsed.sessions) {
    if (!isValidSession(raw)) {
      return { ok: false, errorCode: 'MALFORMED_SESSION' };
    }
    validSessions.push({
      id: raw.id.trim(),
      mode: raw.mode === 'countdown' || raw.mode === 'flowtime' ? raw.mode : 'pomodoro',
      tagId: typeof raw.tagId === 'string' && raw.tagId ? raw.tagId : 'study',
      tagName: typeof raw.tagName === 'string' ? raw.tagName : 'Study',
      tagColor: /^#[0-9a-fA-F]{6}$/.test(raw.tagColor || '') ? raw.tagColor : '#e86f3a',
      startedAt: Number(raw.startedAt),
      endedAt: Number(raw.endedAt),
      dateKey: typeof raw.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateKey)
        ? raw.dateKey
        : localDateKey(Number(raw.startedAt)),
      focusMs: Math.round(Number(raw.focusMs)),
      breakMs: Math.round(Number(raw.breakMs) || 0),
      breakCount: Math.max(0, Math.round(Number(raw.breakCount) || 0)),
      completedTarget: Boolean(raw.completedTarget),
    });
  }

  const rawTags = Array.isArray(parsed.tags)
    ? parsed.tags.map(normalizeTag).filter(Boolean)
    : [];

  const mergedPrefs = parsed.preferences && typeof parsed.preferences === 'object'
    ? normalizePrefs({
        ...parsed.preferences,
        tags: rawTags.length > 0 ? rawTags : parsed.preferences.tags,
      })
    : null;

  const hasGamification = Boolean(parsed.gamification && typeof parsed.gamification === 'object');
  const hasPresets = Array.isArray(parsed.presets);

  return {
    ok: true,
    data: {
      preferences: mergedPrefs,
      tags: rawTags,
      sessions: validSessions,
      hasNotes: typeof parsed.notes === 'string',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      hasTasks: Array.isArray(parsed.tasks),
      tasks: Array.isArray(parsed.tasks) ? normalizeTasks(parsed.tasks) : [],
      hasGamification,
      gamification: hasGamification ? normalizeGamificationState(parsed.gamification) : null,
      hasPresets,
      presets: hasPresets ? normalizePresets(parsed.presets) : [],
    },
  };
}

export function exportBackupFile(payload) {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStr = localDateKey(Date.now());
  const a = document.createElement('a');
  a.href = url;
  a.download = `kairo-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
