import { localDateKey } from './timer-engine.js';

export const GAMIFICATION_STORAGE_KEY = 'kairo_gamification_v1';

export const SCENE_THEMES = ['botany', 'expedition', 'companion', 'rpg'];

export const PLANT_SPECIES = [
  { id: 'bonsai', cost: 0, color: '#4c7448', accent: '#86efac' },
  { id: 'cactus', cost: 0, color: '#10b981', accent: '#fde047' },
  { id: 'sakura', cost: 40, color: '#ec4899', accent: '#fbcfe8' },
  { id: 'monstera', cost: 50, color: '#059669', accent: '#6ee7b7' },
  { id: 'pine', cost: 60, color: '#0f766e', accent: '#5eead4' },
  { id: 'lotus', cost: 80, color: '#8b5cf6', accent: '#f5d0fe' },
];

export const EXPEDITION_BIOMES = [
  { id: 'alpine', cost: 0, skyA: '#1e3a5f', skyB: '#3b82f6', ground: '#334155' },
  { id: 'kyoto', cost: 60, skyA: '#311b3b', skyB: '#be4d66', ground: '#2a1c28' },
  { id: 'desert', cost: 80, skyA: '#0f172a', skyB: '#312e81', ground: '#92400e' },
  { id: 'lunar', cost: 120, skyA: '#020617', skyB: '#0f172a', ground: '#475569' },
];

export const COMPANION_CREATURES = [
  { id: 'fox', cost: 0 },
  { id: 'cat', cost: 70 },
  { id: 'spirit', cost: 90 },
];

export const COMPANION_ACTIVITIES = ['reading', 'writing', 'knitting', 'tea'];

export const COMPANION_ACCESSORIES = [
  { id: 'glasses', cost: 35 },
  { id: 'scarf', cost: 45 },
  { id: 'headphones', cost: 60 },
  { id: 'mug', cost: 30 },
  { id: 'hat', cost: 75 },
];

export const AVATAR_FRAMES = [
  { id: 'default', cost: 0, ring: 'var(--surface-border)' },
  { id: 'gold', cost: 90, ring: '#f59e0b' },
  { id: 'cyber', cost: 100, ring: '#00e5ff' },
  { id: 'botanical', cost: 85, ring: '#10b981' },
];

export const RPG_BOSSES = [
  { id: 'scroll_dragon', color: '#ef4444' },
  { id: 'procrastination_golem', color: '#f59e0b' },
  { id: 'notification_hydra', color: '#8b5cf6' },
];

export const SURPRISE_TITLES = [
  'title_slayer',
  'title_architect',
  'title_keeper',
  'title_botanist',
];

export const TASK_DIFFICULTIES = {
  easy: { xp: 15, coins: 5 },
  medium: { xp: 30, coins: 10 },
  hard: { xp: 60, coins: 20 },
};

const DEFAULT_UNLOCKED = [
  'species:bonsai',
  'species:cactus',
  'biome:alpine',
  'creature:fox',
  'frame:default',
];

export function createDefaultGamificationState() {
  return {
    level: 1,
    xp: 0,
    coins: 0,
    hp: 100,
    maxHp: 100,
    philosophy: 'compassionate',
    activeScene: 'botany',
    selectedSpecies: 'bonsai',
    selectedBiome: 'alpine',
    selectedCreature: 'fox',
    companionActivity: 'reading',
    equippedAccessories: [],
    equippedFrame: 'default',
    activeTitle: null,
    activeBossIndex: 0,
    unlockedItems: [...DEFAULT_UNLOCKED],
    unlockedTitles: [],
    garden: [],
    habits: [],
    realRewards: [],
    dailyGoalBonusDateKey: null,
    lastHabitRolloverDateKey: null,
  };
}

export function xpRequiredForLevel(level = 1) {
  const safeLevel = Math.max(1, Math.round(Number(level) || 1));
  return 100 + (safeLevel - 1) * 40;
}

export function normalizeGamificationState(raw) {
  const defaults = createDefaultGamificationState();
  if (!raw || typeof raw !== 'object') return defaults;

  const unlockedSet = new Set(DEFAULT_UNLOCKED);
  if (Array.isArray(raw.unlockedItems)) {
    for (const k of raw.unlockedItems) {
      if (typeof k === 'string' && k.includes(':')) unlockedSet.add(k);
    }
  }

  const validSpecies = PLANT_SPECIES.some((s) => s.id === raw.selectedSpecies)
    ? raw.selectedSpecies
    : defaults.selectedSpecies;
  const validBiome = EXPEDITION_BIOMES.some((b) => b.id === raw.selectedBiome)
    ? raw.selectedBiome
    : defaults.selectedBiome;
  const validCreature = COMPANION_CREATURES.some((c) => c.id === raw.selectedCreature)
    ? raw.selectedCreature
    : defaults.selectedCreature;
  const validActivity = COMPANION_ACTIVITIES.includes(raw.companionActivity)
    ? raw.companionActivity
    : defaults.companionActivity;
  const validFrame = AVATAR_FRAMES.some((f) => f.id === raw.equippedFrame)
    ? raw.equippedFrame
    : defaults.equippedFrame;

  const accSet = new Set();
  if (Array.isArray(raw.equippedAccessories)) {
    for (const a of raw.equippedAccessories) {
      if (COMPANION_ACCESSORIES.some((item) => item.id === a)) accSet.add(a);
    }
  }

  const titles = Array.isArray(raw.unlockedTitles)
    ? raw.unlockedTitles.filter((t) => SURPRISE_TITLES.includes(t))
    : [];

  const garden = Array.isArray(raw.garden)
    ? raw.garden
        .filter((g) => g && typeof g === 'object' && PLANT_SPECIES.some((s) => s.id === g.speciesId))
        .map((g) => ({
          id: typeof g.id === 'string' ? g.id : `plant-${Math.random().toString(36).slice(2, 8)}`,
          speciesId: g.speciesId,
          dateKey: typeof g.dateKey === 'string' ? g.dateKey : localDateKey(),
          focusMs: Math.max(0, Number(g.focusMs) || 0),
          stage: Math.max(1, Math.min(5, Math.round(Number(g.stage) || 5))),
          tagId: typeof g.tagId === 'string' ? g.tagId : 'study',
        }))
    : [];

  const habits = Array.isArray(raw.habits)
    ? raw.habits
        .filter((h) => h && typeof h === 'object' && typeof h.id === 'string' && typeof h.name === 'string' && h.name.trim())
        .map((h) => ({
          id: h.id,
          name: h.name.trim().slice(0, 64),
          streak: Math.max(0, Math.round(Number(h.streak) || 0)),
          completedToday: Boolean(h.completedToday),
          lastCompletedDateKey: typeof h.lastCompletedDateKey === 'string' ? h.lastCompletedDateKey : null,
        }))
    : [];

  const realRewards = Array.isArray(raw.realRewards)
    ? raw.realRewards
        .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.name === 'string' && r.name.trim())
        .map((r) => ({
          id: r.id,
          name: r.name.trim().slice(0, 64),
          cost: Math.max(1, Math.min(10000, Math.round(Number(r.cost) || 50))),
          redeemedCount: Math.max(0, Math.round(Number(r.redeemedCount) || 0)),
        }))
    : [];

  const philosophy = raw.philosophy === 'challenge' ? 'challenge' : 'compassionate';
  const maxHp = 100;
  const hp = philosophy === 'compassionate'
    ? 100
    : Math.max(0, Math.min(maxHp, Math.round(Number(raw.hp) ?? 100)));

  return {
    level: Math.max(1, Math.round(Number(raw.level) || 1)),
    xp: Math.max(0, Math.round(Number(raw.xp) || 0)),
    coins: Math.max(0, Math.round(Number(raw.coins) || 0)),
    hp,
    maxHp,
    philosophy,
    activeScene: SCENE_THEMES.includes(raw.activeScene) ? raw.activeScene : 'botany',
    selectedSpecies: validSpecies,
    selectedBiome: validBiome,
    selectedCreature: validCreature,
    companionActivity: validActivity,
    equippedAccessories: Array.from(accSet),
    equippedFrame: validFrame,
    activeTitle: SURPRISE_TITLES.includes(raw.activeTitle) ? raw.activeTitle : (titles[0] || null),
    activeBossIndex: Math.max(0, Math.round(Number(raw.activeBossIndex) || 0)) % RPG_BOSSES.length,
    unlockedItems: Array.from(unlockedSet),
    unlockedTitles: Array.from(new Set(titles)),
    garden,
    habits,
    realRewards,
    dailyGoalBonusDateKey: typeof raw.dailyGoalBonusDateKey === 'string' ? raw.dailyGoalBonusDateKey : null,
    lastHabitRolloverDateKey: typeof raw.lastHabitRolloverDateKey === 'string' ? raw.lastHabitRolloverDateKey : null,
  };
}

export function loadGamification() {
  try {
    const raw = localStorage.getItem(GAMIFICATION_STORAGE_KEY);
    if (!raw) return createDefaultGamificationState();
    return normalizeGamificationState(JSON.parse(raw));
  } catch {
    return createDefaultGamificationState();
  }
}

export function saveGamification(state) {
  try {
    localStorage.setItem(GAMIFICATION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyXpAndCoins(state, { xpDelta = 0, coinsDelta = 0, hpDelta = 0 } = {}) {
  let level = state.level;
  let xp = Math.max(0, state.xp + Math.round(xpDelta));
  const coins = Math.max(0, state.coins + Math.round(coinsDelta));

  let leveledUp = false;
  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    leveledUp = true;
  }

  let hp = state.hp;
  if (state.philosophy === 'challenge') {
    hp = Math.max(0, Math.min(state.maxHp, hp + Math.round(hpDelta)));
  } else {
    hp = state.maxHp;
  }

  return {
    nextState: { ...state, level, xp, coins, hp },
    leveledUp,
    newLevel: level,
  };
}

function getYesterdayKey(todayKey) {
  const [y, m, d] = todayKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d - 1);
  return localDateKey(dt.getTime());
}

export function rolloverDailyHabits(state, todayKey = localDateKey()) {
  if (state.lastHabitRolloverDateKey === todayKey) {
    return { nextState: state, missedCount: 0, hpPenalty: 0, revived: false };
  }

  if (!state.lastHabitRolloverDateKey) {
    return {
      nextState: { ...state, lastHabitRolloverDateKey: todayKey },
      missedCount: 0,
      hpPenalty: 0,
      revived: false,
    };
  }

  const yesterdayKey = getYesterdayKey(todayKey);
  let missedCount = 0;

  const updatedHabits = state.habits.map((h) => {
    const wasCompletedYesterday = h.lastCompletedDateKey === yesterdayKey || h.completedToday;
    if (!wasCompletedYesterday) missedCount += 1;
    const keepStreak = h.lastCompletedDateKey === yesterdayKey;
    return {
      ...h,
      completedToday: false,
      streak: keepStreak ? h.streak : 0,
    };
  });

  let hp = state.hp;
  let hpPenalty = 0;
  let revived = false;

  if (state.philosophy === 'challenge' && missedCount > 0) {
    hpPenalty = missedCount * 10;
    hp = Math.max(0, state.hp - hpPenalty);
    if (hp === 0) {
      hp = 50;
      revived = true;
    }
  } else if (state.philosophy === 'compassionate') {
    hp = state.maxHp;
  }

  return {
    nextState: {
      ...state,
      hp,
      habits: updatedHabits,
      lastHabitRolloverDateKey: todayKey,
    },
    missedCount,
    hpPenalty,
    revived,
  };
}

export function awardFocusSession(
  state,
  { focusMs, completedTarget, dateKey = localDateKey(), tagId = 'study', sceneEnabled = false, rng = Math.random }
) {
  const focusMinutes = Math.max(0, focusMs / 60_000);
  let xpGained = Math.max(5, Math.round(focusMinutes * 2)) + (completedTarget ? 10 : 0);
  let coinsGained = Math.max(2, Math.round(focusMinutes * 0.8)) + (completedTarget ? 5 : 0);
  const hpDelta = state.philosophy === 'challenge' ? 8 : 0;

  let next = { ...state };
  let plantedSpecies = null;
  let bossDefeated = null;
  let lootDrop = null;

  if (sceneEnabled && state.activeScene === 'botany') {
    const stage = completedTarget || focusMinutes >= 15
      ? 5
      : Math.max(1, Math.min(4, Math.ceil((focusMinutes / 15) * 4)));
    const entry = {
      id: `plant-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      speciesId: state.selectedSpecies,
      dateKey,
      focusMs: Math.round(focusMs),
      stage,
      tagId,
    };
    next = {
      ...next,
      garden: [entry, ...next.garden],
    };
    plantedSpecies = state.selectedSpecies;
  }

  if (sceneEnabled && state.activeScene === 'rpg' && (completedTarget || focusMinutes >= 1)) {
    const defeatedBoss = RPG_BOSSES[state.activeBossIndex % RPG_BOSSES.length];
    bossDefeated = defeatedBoss.id;
    xpGained += 15;
    coinsGained += 10;

    next = {
      ...next,
      activeBossIndex: (state.activeBossIndex + 1) % RPG_BOSSES.length,
    };

    if (rng() < 0.2) {
      const unownedAccessories = COMPANION_ACCESSORIES
        .filter((a) => !next.unlockedItems.includes(`accessory:${a.id}`));
      const unownedTitles = SURPRISE_TITLES.filter((t) => !next.unlockedTitles.includes(t));

      if (unownedAccessories.length > 0) {
        const picked = unownedAccessories[Math.floor(rng() * unownedAccessories.length) % unownedAccessories.length];
        next = {
          ...next,
          unlockedItems: [...next.unlockedItems, `accessory:${picked.id}`],
        };
        lootDrop = { type: 'accessory', id: picked.id };
      } else if (unownedTitles.length > 0) {
        const pickedTitle = unownedTitles[Math.floor(rng() * unownedTitles.length) % unownedTitles.length];
        next = {
          ...next,
          unlockedTitles: [...next.unlockedTitles, pickedTitle],
          activeTitle: next.activeTitle || pickedTitle,
        };
        lootDrop = { type: 'title', id: pickedTitle };
      } else {
        coinsGained += 20;
        lootDrop = { type: 'coins', amount: 20 };
      }
    }
  }

  const applied = applyXpAndCoins(next, { xpDelta: xpGained, coinsDelta: coinsGained, hpDelta });
  return {
    nextState: applied.nextState,
    rewardSummary: {
      xpGained,
      coinsGained,
      leveledUp: applied.leveledUp,
      newLevel: applied.newLevel,
      plantedSpecies,
      bossDefeated,
      lootDrop,
    },
  };
}

export function checkAndAwardDailyGoalBonus(state, { todayFocusMs, dailyGoalMin, todayKey = localDateKey() }) {
  if (state.dailyGoalBonusDateKey === todayKey) {
    return { nextState: state, awarded: false };
  }
  const goalMs = Math.max(1, Number(dailyGoalMin) || 120) * 60_000;
  if (todayFocusMs < goalMs) {
    return { nextState: state, awarded: false };
  }
  const applied = applyXpAndCoins(state, { xpDelta: 50, coinsDelta: 25, hpDelta: 5 });
  return {
    nextState: { ...applied.nextState, dailyGoalBonusDateKey: todayKey },
    awarded: true,
    xpGained: 50,
    coinsGained: 25,
    leveledUp: applied.leveledUp,
    newLevel: applied.newLevel,
  };
}

export function toggleHabitComplete(state, habitId, todayKey = localDateKey()) {
  const target = state.habits.find((h) => h.id === habitId);
  if (!target || target.completedToday) {
    return { nextState: state, awarded: false };
  }

  const updatedHabits = state.habits.map((h) =>
    h.id === habitId
      ? {
          ...h,
          completedToday: true,
          streak: h.streak + 1,
          lastCompletedDateKey: todayKey,
        }
      : h
  );

  const applied = applyXpAndCoins(
    { ...state, habits: updatedHabits },
    { xpDelta: 20, coinsDelta: 8, hpDelta: 5 }
  );

  return {
    nextState: applied.nextState,
    awarded: true,
    xpGained: 20,
    coinsGained: 8,
    leveledUp: applied.leveledUp,
    newLevel: applied.newLevel,
  };
}

export function purchaseCatalogItem(state, itemKey, cost) {
  if (state.unlockedItems.includes(itemKey)) {
    return { ok: true, alreadyOwned: true, nextState: state };
  }
  const safeCost = Math.max(0, Math.round(Number(cost) || 0));
  if (state.coins < safeCost) {
    return { ok: false, reason: 'INSUFFICIENT_COINS', nextState: state };
  }
  return {
    ok: true,
    alreadyOwned: false,
    nextState: {
      ...state,
      coins: state.coins - safeCost,
      unlockedItems: [...state.unlockedItems, itemKey],
    },
  };
}

export function equipCatalogItem(state, category, itemId) {
  const key = `${category}:${itemId}`;
  if (!state.unlockedItems.includes(key)) {
    return state;
  }
  if (category === 'species') return { ...state, selectedSpecies: itemId };
  if (category === 'biome') return { ...state, selectedBiome: itemId };
  if (category === 'creature') return { ...state, selectedCreature: itemId };
  if (category === 'frame') return { ...state, equippedFrame: itemId };
  if (category === 'accessory') {
    const exists = state.equippedAccessories.includes(itemId);
    const equippedAccessories = exists
      ? state.equippedAccessories.filter((x) => x !== itemId)
      : [...state.equippedAccessories, itemId];
    return { ...state, equippedAccessories };
  }
  return state;
}

export function redeemRealReward(state, rewardId) {
  const reward = state.realRewards.find((r) => r.id === rewardId);
  if (!reward) return { ok: false, reason: 'NOT_FOUND', nextState: state };
  if (state.coins < reward.cost) return { ok: false, reason: 'INSUFFICIENT_COINS', nextState: state };

  return {
    ok: true,
    reward,
    nextState: {
      ...state,
      coins: state.coins - reward.cost,
      realRewards: state.realRewards.map((r) =>
        r.id === rewardId ? { ...r, redeemedCount: r.redeemedCount + 1 } : r
      ),
    },
  };
}
