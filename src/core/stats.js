import { localDateKey } from './timer-engine.js';

function addDays(dateObj, deltaDays) {
  const copy = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  copy.setDate(copy.getDate() + deltaDays);
  return copy;
}

function getMondayOfWeek(dateObj) {
  const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diffToMonday);
  return d;
}

export function formatDurationCompact(ms) {
  const safeMs = Math.max(0, Number(ms) || 0);
  const totalMinutes = Math.floor(safeMs / 60_000);
  const totalSeconds = Math.floor(safeMs / 1000);
  if (totalMinutes < 1) {
    return `${totalSeconds}s`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function computeStats(sessions = [], tags = [], now = Date.now(), resolveTagName = null) {
  const nowDate = new Date(now);
  const todayKey = localDateKey(now);
  const yesterdayKey = localDateKey(addDays(nowDate, -1).getTime());

  const weekStart = getMondayOfWeek(nowDate);
  const weekStartKey = localDateKey(weekStart.getTime());

  const monthStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1);
  const monthStartKey = localDateKey(monthStart.getTime());

  const dailyFocusMap = new Map();
  const tagMap = new Map(tags.map((t) => [t.id, t]));
  const tagTotals = new Map();

  let todayFocusMs = 0;
  let todayBreakMs = 0;
  let weekFocusMs = 0;
  let monthFocusMs = 0;
  let totalFocusMs = 0;
  let totalBreakMs = 0;

  for (const s of sessions) {
    if (!s || typeof s !== 'object') continue;
    const focusMs = Math.max(0, Number(s.focusMs) || 0);
    const breakMs = Math.max(0, Number(s.breakMs) || 0);
    const key = typeof s.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dateKey)
      ? s.dateKey
      : localDateKey(s.startedAt || now);

    totalFocusMs += focusMs;
    totalBreakMs += breakMs;
    dailyFocusMap.set(key, (dailyFocusMap.get(key) || 0) + focusMs);

    if (key === todayKey) {
      todayFocusMs += focusMs;
      todayBreakMs += breakMs;
    }
    if (key >= weekStartKey && key <= todayKey) {
      weekFocusMs += focusMs;
    }
    if (key >= monthStartKey && key <= todayKey) {
      monthFocusMs += focusMs;
    }

    const tid = s.tagId || 'unknown';
    const existing = tagTotals.get(tid);
    const activeTag = tagMap.get(tid);
    const displayName = activeTag
      ? (resolveTagName ? resolveTagName(activeTag) : activeTag.name)
      : (s.tagName || tid);
    const color = activeTag ? activeTag.color : (s.tagColor || '#9ca3af');

    if (existing) {
      existing.focusMs += focusMs;
      existing.count += 1;
    } else {
      tagTotals.set(tid, {
        tagId: tid,
        name: displayName,
        color,
        focusMs,
        count: 1,
        isDeleted: !activeTag,
      });
    }
  }

  const totalCombinedMs = totalFocusMs + totalBreakMs;
  const focusRatio = totalCombinedMs > 0
    ? Math.round((totalFocusMs / totalCombinedMs) * 100)
    : null;

  // Compute streaks based on consecutive local calendar days with focusMs > 0
  const activeDates = Array.from(dailyFocusMap.entries())
    .filter(([, ms]) => ms > 0)
    .map(([k]) => k)
    .sort();

  let bestStreak = 0;
  let run = 0;
  let prevDate = null;

  for (const k of activeDates) {
    const [y, m, d] = k.split('-').map(Number);
    const curr = new Date(y, m - 1, d);
    if (prevDate) {
      const expectedNext = addDays(prevDate, 1);
      if (localDateKey(expectedNext.getTime()) === k) {
        run += 1;
      } else {
        run = 1;
      }
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevDate = curr;
  }

  let currentStreak = 0;
  let cursor = (dailyFocusMap.get(todayKey) || 0) > 0
    ? new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate())
    : (dailyFocusMap.get(yesterdayKey) || 0) > 0
      ? addDays(nowDate, -1)
      : null;

  while (cursor) {
    const k = localDateKey(cursor.getTime());
    if ((dailyFocusMap.get(k) || 0) > 0) {
      currentStreak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  // 16-week (112-day) Monday-aligned calendar heatmap ending on Sunday of current week
  const currentMonday = getMondayOfWeek(nowDate);
  const gridStart = addDays(currentMonday, -(15 * 7));
  const heatmap = [];

  for (let i = 0; i < 112; i++) {
    const cellDate = addDays(gridStart, i);
    const dateKey = localDateKey(cellDate.getTime());
    const focusMs = dailyFocusMap.get(dateKey) || 0;
    const isFuture = dateKey > todayKey;
    const isToday = dateKey === todayKey;

    let level = 0;
    if (focusMs > 0) {
      const mins = focusMs / 60_000;
      if (mins < 25) level = 1;
      else if (mins < 60) level = 2;
      else if (mins < 120) level = 3;
      else level = 4;
    }

    heatmap.push({ dateKey, focusMs, level, isFuture, isToday });
  }

  const tagBreakdown = Array.from(tagTotals.values())
    .sort((a, b) => b.focusMs - a.focusMs)
    .map((item) => ({
      ...item,
      percent: totalFocusMs > 0 ? Math.round((item.focusMs / totalFocusMs) * 100) : 0,
    }));

  return {
    todayFocusMs,
    todayBreakMs,
    weekFocusMs,
    monthFocusMs,
    totalFocusMs,
    totalBreakMs,
    focusRatio,
    currentStreak,
    bestStreak,
    heatmap,
    tagBreakdown,
    sessionCount: sessions.length,
  };
}
