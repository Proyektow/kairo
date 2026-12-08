import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { localDateKey, splitSessionAcrossMidnight } from '../src/core/timer-engine.js';
import {
  COMPANION_ACCESSORIES,
  SURPRISE_TITLES,
  createDefaultGamificationState,
  xpRequiredForLevel,
  applyXpAndCoins,
  rolloverDailyHabits,
  awardFocusSession,
  checkAndAwardDailyGoalBonus,
  toggleHabitComplete,
  purchaseCatalogItem,
  equipCatalogItem,
  redeemRealReward,
} from '../src/core/gamification.js';
import { addPreset, removePreset } from '../src/core/presets.js';
import { createDefaultPrefs, normalizePrefs } from '../src/core/storage.js';
import { buildBackupPayload, validateAndParseBackup } from '../src/core/backup.js';

describe('Midnight Session Splitter', () => {
  it('keeps single-day session intact as a 1-element array', () => {
    const start = new Date(2026, 5, 10, 14, 0, 0).getTime();
    const end = new Date(2026, 5, 10, 14, 25, 0).getTime();
    const rec = {
      id: 'sess-single',
      mode: 'pomodoro',
      tagId: 'study',
      tagName: 'Study',
      tagColor: '#e86f3a',
      startedAt: start,
      endedAt: end,
      dateKey: localDateKey(start),
      focusMs: 1_500_000,
      breakMs: 0,
      breakCount: 0,
      completedTarget: true,
    };

    const slices = splitSessionAcrossMidnight(rec);
    assert.equal(slices.length, 1);
    assert.equal(slices[0].id, 'sess-single');
    assert.equal(slices[0].focusMs, 1_500_000);
    assert.equal(slices[0].dateKey, '2026-06-10');
  });

  it('splits a session crossing 1 midnight proportionally with exact ms conservation', () => {
    const start = new Date(2026, 5, 10, 23, 40, 0).getTime(); // 20 min before midnight
    const end = new Date(2026, 5, 11, 0, 40, 0).getTime(); // 40 min after midnight (total 60m)
    const rec = {
      id: 'sess-mid-1',
      mode: 'flowtime',
      tagId: 'code',
      tagName: 'Code',
      tagColor: '#38bdf8',
      startedAt: start,
      endedAt: end,
      dateKey: localDateKey(start),
      focusMs: 3_000_000, // 50m focus
      breakMs: 600_000, // 10m break
      breakCount: 1,
      completedTarget: false,
    };

    const slices = splitSessionAcrossMidnight(rec);
    assert.equal(slices.length, 2);
    assert.equal(slices[0].dateKey, '2026-06-10');
    assert.equal(slices[1].dateKey, '2026-06-11');
    assert.equal(slices[0].id, 'sess-mid-1');
    assert.equal(slices[1].id, 'sess-mid-1-d1');

    const totalFocus = slices.reduce((acc, s) => acc + s.focusMs, 0);
    const totalBreak = slices.reduce((acc, s) => acc + s.breakMs, 0);
    assert.equal(totalFocus, rec.focusMs);
    assert.equal(totalBreak, rec.breakMs);
    assert.ok(Math.abs(slices[0].focusMs - 1_000_000) <= 5);
    assert.ok(Math.abs(slices[1].focusMs - 2_000_000) <= 5);
  });

  it('splits a long session crossing 2 midnights into 3 slices conserving totals', () => {
    const start = new Date(2026, 5, 10, 23, 0, 0).getTime(); // June 10 23:00
    const end = new Date(2026, 5, 12, 1, 0, 0).getTime(); // June 12 01:00 (26 hours)
    const rec = {
      id: 'sess-mid-2',
      mode: 'countdown',
      tagId: 'work',
      tagName: 'Work',
      tagColor: '#10b981',
      startedAt: start,
      endedAt: end,
      dateKey: localDateKey(start),
      focusMs: 7_200_000,
      breakMs: 900_000,
      breakCount: 2,
      completedTarget: true,
    };

    const slices = splitSessionAcrossMidnight(rec);
    assert.equal(slices.length, 3);
    assert.deepEqual(
      slices.map((s) => s.dateKey),
      ['2026-06-10', '2026-06-11', '2026-06-12']
    );
    assert.equal(slices.reduce((a, s) => a + s.focusMs, 0), rec.focusMs);
    assert.equal(slices.reduce((a, s) => a + s.breakMs, 0), rec.breakMs);
  });
});

describe('Gamification XP, Philosophy, Scenes & Shop', () => {
  it('computes level curve and carries overflow XP across multiple levels', () => {
    assert.equal(xpRequiredForLevel(1), 100);
    assert.equal(xpRequiredForLevel(2), 140);
    assert.equal(xpRequiredForLevel(3), 180);

    const g0 = createDefaultGamificationState();
    const res = applyXpAndCoins(g0, { xpDelta: 265, coinsDelta: 50 });
    // 265 - 100 (lvl 1->2) = 165; 165 - 140 (lvl 2->3) = 25 remaining at lvl 3
    assert.equal(res.leveledUp, true);
    assert.equal(res.newLevel, 3);
    assert.equal(res.nextState.level, 3);
    assert.equal(res.nextState.xp, 25);
    assert.equal(res.nextState.coins, 50);
  });

  it('handles rolloverDailyHabits for Compassionate vs Challenge mode with HP revive', () => {
    const base = {
      ...createDefaultGamificationState(),
      lastHabitRolloverDateKey: '2026-06-09',
      habits: [
        { id: 'h1', name: 'Read', streak: 3, completedToday: true, lastCompletedDateKey: '2026-06-09' },
        { id: 'h2', name: 'Drill', streak: 4, completedToday: false, lastCompletedDateKey: '2026-06-07' },
      ],
    };

    // Compassionate keeps 100 HP regardless of missed habits
    const comp = rolloverDailyHabits({ ...base, philosophy: 'compassionate', hp: 100 }, '2026-06-10');
    assert.equal(comp.hpPenalty, 0);
    assert.equal(comp.nextState.hp, 100);
    assert.equal(comp.nextState.habits[0].streak, 3);
    assert.equal(comp.nextState.habits[0].completedToday, false);
    assert.equal(comp.nextState.habits[1].streak, 0);

    // Challenge deals -10 HP per missed habit
    const chal = rolloverDailyHabits({ ...base, philosophy: 'challenge', hp: 80 }, '2026-06-10');
    assert.equal(chal.missedCount, 1);
    assert.equal(chal.hpPenalty, 10);
    assert.equal(chal.revived, false);
    assert.equal(chal.nextState.hp, 70);

    // Reaching 0 HP triggers soft revive to 50 HP
    const revive = rolloverDailyHabits({ ...base, philosophy: 'challenge', hp: 10 }, '2026-06-10');
    assert.equal(revive.hpPenalty, 10);
    assert.equal(revive.revived, true);
    assert.equal(revive.nextState.hp, 50);
  });

  it('awards Botany garden entries across 5 stages and RPG boss chest + deterministic loot drops', () => {
    const g0 = createDefaultGamificationState();

    // Botany plants entry
    const bot = awardFocusSession(
      { ...g0, activeScene: 'botany', selectedSpecies: 'bonsai' },
      { focusMs: 25 * 60_000, completedTarget: true, dateKey: '2026-06-10', tagId: 'study', sceneEnabled: true }
    );
    assert.equal(bot.rewardSummary.plantedSpecies, 'bonsai');
    assert.equal(bot.nextState.garden.length, 1);
    assert.equal(bot.nextState.garden[0].stage, 5);

    // Short unfinished manual save scales stages 1..4 cleanly
    const earlyBot = awardFocusSession(
      { ...g0, activeScene: 'botany', selectedSpecies: 'cactus' },
      { focusMs: 2 * 60_000, completedTarget: false, dateKey: '2026-06-10', tagId: 'study', sceneEnabled: true }
    );
    assert.equal(earlyBot.nextState.garden[0].stage, 1);

    // RPG defeats boss, cycles boss index, grants deterministic surprise loot (rng = 0.05 < 0.2)
    const rpg1 = awardFocusSession(
      { ...g0, activeScene: 'rpg', activeBossIndex: 0 },
      { focusMs: 25 * 60_000, completedTarget: true, dateKey: '2026-06-10', tagId: 'study', sceneEnabled: true, rng: () => 0.05 }
    );
    assert.equal(rpg1.rewardSummary.bossDefeated, 'scroll_dragon');
    assert.equal(rpg1.nextState.activeBossIndex, 1);
    assert.equal(rpg1.rewardSummary.lootDrop.type, 'accessory');

    // When all accessories owned, drops surprise title
    let allAcc = {
      ...g0,
      activeScene: 'rpg',
      unlockedItems: [
        ...g0.unlockedItems,
        ...COMPANION_ACCESSORIES.map((a) => `accessory:${a.id}`),
      ],
    };
    const rpgTitle = awardFocusSession(allAcc, {
      focusMs: 25 * 60_000,
      completedTarget: true,
      dateKey: '2026-06-10',
      sceneEnabled: true,
      rng: () => 0.05,
    });
    assert.equal(rpgTitle.rewardSummary.lootDrop.type, 'title');

    // When all accessories & titles owned, grants bonus +20 coins
    allAcc = { ...allAcc, unlockedTitles: [...SURPRISE_TITLES] };
    const rpgCoins = awardFocusSession(allAcc, {
      focusMs: 25 * 60_000,
      completedTarget: true,
      dateKey: '2026-06-10',
      sceneEnabled: true,
      rng: () => 0.05,
    });
    assert.equal(rpgCoins.rewardSummary.lootDrop.type, 'coins');
    assert.equal(rpgCoins.rewardSummary.lootDrop.amount, 20);
  });

  it('awards Daily Focus Goal bonus once per day', () => {
    const g0 = createDefaultGamificationState();
    const under = checkAndAwardDailyGoalBonus(g0, {
      todayFocusMs: 60 * 60_000,
      dailyGoalMin: 120,
      todayKey: '2026-06-10',
    });
    assert.equal(under.awarded, false);

    const hit = checkAndAwardDailyGoalBonus(g0, {
      todayFocusMs: 120 * 60_000,
      dailyGoalMin: 120,
      todayKey: '2026-06-10',
    });
    assert.equal(hit.awarded, true);
    assert.equal(hit.xpGained, 50);
    assert.equal(hit.coinsGained, 25);

    // Second call on same day does not double-award
    const again = checkAndAwardDailyGoalBonus(hit.nextState, {
      todayFocusMs: 150 * 60_000,
      dailyGoalMin: 120,
      todayKey: '2026-06-10',
    });
    assert.equal(again.awarded, false);
  });

  it('completes habits once per day, buys/equips shop items, and redeems real rewards', () => {
    const g0 = {
      ...createDefaultGamificationState(),
      philosophy: 'challenge',
      hp: 80,
      coins: 150,
      habits: [{ id: 'h1', name: 'Review Notes', streak: 2, completedToday: false, lastCompletedDateKey: null }],
      realRewards: [{ id: 'r1', name: '1 Episode', cost: 40, redeemedCount: 0 }],
    };

    const hRes = toggleHabitComplete(g0, 'h1', '2026-06-10');
    assert.equal(hRes.awarded, true);
    assert.equal(hRes.nextState.habits[0].streak, 3);
    assert.equal(hRes.nextState.hp, 85);
    assert.equal(hRes.nextState.coins, 158);

    // Guard second toggle same day
    const hAgain = toggleHabitComplete(hRes.nextState, 'h1', '2026-06-10');
    assert.equal(hAgain.awarded, false);

    // Purchase & equip species + accessory toggle
    const buyFail = purchaseCatalogItem(hRes.nextState, 'biome:lunar', 999);
    assert.equal(buyFail.ok, false);
    assert.equal(buyFail.reason, 'INSUFFICIENT_COINS');

    const buyOk = purchaseCatalogItem(hRes.nextState, 'accessory:glasses', 35);
    assert.equal(buyOk.ok, true);
    assert.equal(buyOk.nextState.coins, 123);

    const eqOn = equipCatalogItem(buyOk.nextState, 'accessory', 'glasses');
    assert.deepEqual(eqOn.equippedAccessories, ['glasses']);
    const eqOff = equipCatalogItem(eqOn, 'accessory', 'glasses');
    assert.deepEqual(eqOff.equippedAccessories, []);

    const buyBiome = purchaseCatalogItem(eqOn, 'biome:kyoto', 60);
    const eqBiome = equipCatalogItem(buyBiome.nextState, 'biome', 'kyoto');
    assert.equal(eqBiome.selectedBiome, 'kyoto');

    // Real-life reward redeem
    const rewOk = redeemRealReward(eqBiome, 'r1');
    assert.equal(rewOk.ok, true);
    assert.equal(rewOk.nextState.realRewards[0].redeemedCount, 1);

    const rewFail = redeemRealReward(rewOk.nextState, 'r1'); // Not enough coins left (23 < 40)
    assert.equal(rewFail.ok, false);
    assert.equal(rewFail.reason, 'INSUFFICIENT_COINS');
  });
});

describe('Presets & Backup v2 Serialization', () => {
  it('enforces max 5 presets and cleanly removes presets', () => {
    let list = [];
    for (let i = 1; i <= 5; i += 1) {
      const res = addPreset(list, {
        id: `p-${i}`,
        name: `Block ${i}`,
        mode: 'pomodoro',
        tagId: 'study',
      });
      assert.equal(res.ok, true);
      list = res.presets;
    }
    assert.equal(list.length, 5);

    const extra = addPreset(list, { id: 'p-6', name: 'Block 6', mode: 'pomodoro', tagId: 'study' });
    assert.equal(extra.ok, false);
    assert.equal(extra.reason, 'LIMIT_REACHED');

    list = removePreset(list, 'p-3');
    assert.equal(list.length, 4);
    assert.equal(list.some((p) => p.id === 'p-3'), false);
  });

  it('round-trips v2 backups with gamification and presets while remaining v1-compatible', () => {
    const prefs = createDefaultPrefs();
    const gState = {
      ...createDefaultGamificationState(),
      level: 4,
      coins: 145,
      selectedSpecies: 'sakura',
      unlockedItems: [...createDefaultGamificationState().unlockedItems, 'species:sakura'],
      garden: [{ id: 'pl-1', speciesId: 'sakura', dateKey: '2026-06-10', focusMs: 1500000, stage: 5, tagId: 'study' }],
      habits: [{ id: 'h-1', name: 'Anki', streak: 5, completedToday: true, lastCompletedDateKey: '2026-06-10' }],
      realRewards: [{ id: 'rw-1', name: 'Matcha Latte', cost: 40, redeemedCount: 2 }],
    };
    const presets = [{ id: 'pre-1', name: 'Oposiciones 50m', mode: 'countdown', tagId: 'study', audioTrack: 'rain' }];

    const payload = buildBackupPayload({
      prefs,
      sessions: [],
      notes: 'test',
      tasks: [{ id: 't1', text: 'Task 1', done: true, difficulty: 'hard', xpClaimed: true }],
      gamification: gState,
      presets,
    });
    assert.equal(payload.schemaVersion, 2);

    const parsed = validateAndParseBackup(JSON.stringify(payload));
    assert.equal(parsed.ok, true);
    assert.equal(parsed.data.hasGamification, true);
    assert.equal(parsed.data.gamification.level, 4);
    assert.equal(parsed.data.gamification.coins, 145);
    assert.equal(parsed.data.gamification.garden.length, 1);
    assert.equal(parsed.data.gamification.habits[0].streak, 5);
    assert.equal(parsed.data.gamification.realRewards[0].redeemedCount, 2);
    assert.equal(parsed.data.hasPresets, true);
    assert.equal(parsed.data.presets.length, 1);
    assert.equal(parsed.data.tasks[0].difficulty, 'hard');
    assert.equal(parsed.data.tasks[0].xpClaimed, true);

    // Legacy v1 backup without gamification / presets remains valid
    const v1Parsed = validateAndParseBackup(
      JSON.stringify({ app: 'kairo', sessions: [], preferences: prefs, tags: prefs.tags })
    );
    assert.equal(v1Parsed.ok, true);
    assert.equal(v1Parsed.data.hasGamification, false);
    assert.equal(v1Parsed.data.hasPresets, false);
  });

  it('defaults gamifiedSceneEnabled to true and gamifiedSceneSize to wide while respecting explicit user overrides', () => {
    const def = createDefaultPrefs();
    assert.equal(def.gamifiedSceneEnabled, true);
    assert.equal(def.gamifiedSceneSize, 'wide');

    const empty = normalizePrefs({});
    assert.equal(empty.gamifiedSceneEnabled, true);
    assert.equal(empty.gamifiedSceneSize, 'wide');

    const custom = normalizePrefs({ gamifiedSceneEnabled: false, gamifiedSceneSize: 'compact' });
    assert.equal(custom.gamifiedSceneEnabled, false);
    assert.equal(custom.gamifiedSceneSize, 'compact');
  });
});
