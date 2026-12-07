import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats, formatDurationCompact } from '../src/core/stats.js';
import { localDateKey } from '../src/core/timer-engine.js';

function makeLocalDay(year, month1, day, hour = 10) {
  return new Date(year, month1 - 1, day, hour, 0, 0).getTime();
}

describe('Stats Aggregator', () => {
  const tags = [
    { id: 'study', name: 'Study', color: '#e86f3a' },
    { id: 'coding', name: 'Coding', color: '#8b5cf6' },
  ];

  it('computes today, week, month totals, focus/break ratio, and category shares accurately', () => {
    // Anchor on Wednesday Dec 9, 2026
    const now = makeLocalDay(2026, 12, 9, 15);
    const mon = makeLocalDay(2026, 12, 7, 11);
    const prevMonth = makeLocalDay(2026, 11, 20, 10);

    const sessions = [
      {
        id: 's1',
        tagId: 'study',
        tagName: 'Study',
        tagColor: '#e86f3a',
        startedAt: now - 40 * 60_000,
        endedAt: now,
        dateKey: localDateKey(now),
        focusMs: 30 * 60_000,
        breakMs: 10 * 60_000,
      },
      {
        id: 's2',
        tagId: 'coding',
        tagName: 'Coding',
        tagColor: '#8b5cf6',
        startedAt: mon,
        endedAt: mon + 60 * 60_000,
        dateKey: localDateKey(mon),
        focusMs: 60 * 60_000,
        breakMs: 0,
      },
      {
        id: 's3',
        tagId: 'archived',
        tagName: 'Old Tag',
        tagColor: '#10b981',
        startedAt: prevMonth,
        endedAt: prevMonth + 30 * 60_000,
        dateKey: localDateKey(prevMonth),
        focusMs: 30 * 60_000,
        breakMs: 10 * 60_000,
      },
    ];

    const stats = computeStats(sessions, tags, now);
    assert.equal(stats.todayFocusMs, 30 * 60_000);
    assert.equal(stats.todayBreakMs, 10 * 60_000);
    assert.equal(stats.weekFocusMs, 90 * 60_000);
    assert.equal(stats.monthFocusMs, 90 * 60_000);
    assert.equal(stats.totalFocusMs, 120 * 60_000);
    assert.equal(stats.totalBreakMs, 20 * 60_000);
    // 120 / 140 = 85.7% -> 86
    assert.equal(stats.focusRatio, 86);
    assert.equal(stats.heatmap.length, 112);

    assert.equal(stats.tagBreakdown[0].tagId, 'coding');
    assert.equal(stats.tagBreakdown[0].percent, 50);
    assert.equal(stats.tagBreakdown[1].tagId, 'study');
    assert.equal(stats.tagBreakdown[1].percent, 25);
    assert.equal(stats.tagBreakdown[2].tagId, 'archived');
    assert.equal(stats.tagBreakdown[2].name, 'Old Tag');
  });

  it('keeps active streak alive when yesterday had focus and today has 0 so far, and tracks bestStreak', () => {
    const now = makeLocalDay(2026, 12, 9, 9);
    const dec8 = makeLocalDay(2026, 12, 8, 18);
    const dec7 = makeLocalDay(2026, 12, 7, 18);
    const dec1 = makeLocalDay(2026, 12, 1, 18);
    const dec2 = makeLocalDay(2026, 12, 2, 18);
    const dec3 = makeLocalDay(2026, 12, 3, 18);

    const sessions = [dec1, dec2, dec3, dec7, dec8].map((ts, i) => ({
      id: `d${i}`,
      tagId: 'study',
      startedAt: ts,
      endedAt: ts + 1000,
      dateKey: localDateKey(ts),
      focusMs: 25 * 60_000,
      breakMs: 0,
    }));

    const stats = computeStats(sessions, tags, now);
    assert.equal(stats.currentStreak, 2); // Dec 7 & Dec 8
    assert.equal(stats.bestStreak, 3); // Dec 1, 2, 3
  });

  it('formats durations concisely', () => {
    assert.equal(formatDurationCompact(45_000), '45s');
    assert.equal(formatDurationCompact(25 * 60_000), '25m');
    assert.equal(formatDurationCompact(120 * 60_000), '2h');
    assert.equal(formatDurationCompact(95 * 60_000), '1h 35m');
  });
});
