import { createI18n } from './i18n/i18n.js';
import {
  createInitialState,
  setMode,
  setPomodoroPhase,
  updateConfig,
  startSession,
  takeBreak,
  resumeFocus,
  computeSnapshot,
  computeClockModeSnapshot,
  discardSession,
  completeOrFinishSession,
  hydrateRestoredState,
  localDateKey,
  splitSessionAcrossMidnight,
} from './core/timer-engine.js';
import {
  loadPrefs,
  savePrefs,
  loadActiveSession,
  saveActiveSession,
  resolveTagDisplayName,
} from './core/storage.js';
import {
  openDB,
  getAllSessions,
  deleteSession,
  bulkPutSessions,
  updateSessionTag,
  clearSessions,
  saveBackground,
  getAllBackgrounds,
  deleteBackground,
  compressImageFile,
} from './core/db.js';
import { createWakeLockManager } from './core/wake-lock.js';
import { createAudioEngine } from './core/audio-engine.js';
import { createOledShiftController } from './core/oled-shift.js';
import { computeStats, formatDurationCompact } from './core/stats.js';
import { buildBackupPayload, validateAndParseBackup, exportBackupFile } from './core/backup.js';
import {
  PLANT_SPECIES,
  EXPEDITION_BIOMES,
  COMPANION_CREATURES,
  COMPANION_ACTIVITIES,
  TASK_DIFFICULTIES,
  loadGamification,
  saveGamification,
  applyXpAndCoins,
  rolloverDailyHabits,
  awardFocusSession,
  checkAndAwardDailyGoalBonus,
  toggleHabitComplete,
  purchaseCatalogItem,
  equipCatalogItem,
  redeemRealReward,
} from './core/gamification.js';
import { loadPresets, savePresets, addPreset, removePreset } from './core/presets.js';

import { createToast } from './ui/toast.js';
import { createZenModeController } from './ui/zen-mode.js';
import { createClockRenderer } from './ui/clock-renderer.js';
import { createRitualOverlay } from './ui/ritual-overlay.js';
import { createControlsController } from './ui/controls.js';
import { createThemeStudio, THEME_META } from './ui/theme-studio.js';
import { createAudioPopover } from './ui/audio-popover.js';
import { createTagManager } from './ui/tag-manager.js';
import { createStatsModal } from './ui/stats-modal.js';
import { createSidePanel } from './ui/side-panel.js';
import { createSceneRenderer } from './ui/scene-renderer.js';
import { createRpgPanel } from './ui/rpg-panel.js';
import { createPresetsBar } from './ui/presets-bar.js';

async function bootstrap() {
  let prefs = loadPrefs();
  const i18n = createI18n(prefs.lang);
  const t = i18n.t;

  const savedSession = loadActiveSession();
  let timerState = savedSession
    ? hydrateRestoredState(savedSession, prefs.timerConfig, prefs.activeTagId)
    : createInitialState(prefs.timerConfig, prefs.activeTagId, prefs.mode);

  let gamificationState = loadGamification();
  let presets = loadPresets();
  let sessions = [];
  let backgrounds = [];
  let activeBgObjectUrl = null;
  let deferredInstallPrompt = null;

  const rootEl = document.documentElement;
  const metaThemeColor = document.getElementById('meta-theme-color');
  const customBgLayer = document.getElementById('custom-bg-layer');
  const langToggleBtn = document.getElementById('btn-lang-toggle');
  const langToggleLabel = document.getElementById('lang-toggle-label');
  const wakeLockBtn = document.getElementById('btn-wake-lock');
  const installBtn = document.getElementById('btn-install-pwa');
  const fullscreenBtn = document.getElementById('btn-fullscreen');
  const sceneToggleBtn = document.getElementById('btn-scene-toggle');
  const iconFsEnter = document.getElementById('icon-fs-enter');
  const iconFsExit = document.getElementById('icon-fs-exit');
  const dailyGoalStripEl = document.getElementById('daily-goal-strip');
  const dailyGoalLabelEl = document.getElementById('daily-goal-label');
  const dailyGoalFillEl = document.getElementById('daily-goal-fill');

  const toast = createToast(document.getElementById('toast-banner'));
  const audioEngine = createAudioEngine();
  const oledShift = createOledShiftController({
    targetEl: document.getElementById('clock-oled-wrapper'),
    intervalMs: 60_000,
  });

  const clockRenderer = createClockRenderer({
    onFlipTick: () => {
      if (prefs.flipSoundEnabled && !prefs.audioMuted) {
        audioEngine.playFlipClick();
      }
    },
  });

  let controls;
  let themeStudio;
  let audioPopover;
  let tagManager;
  let statsModal;
  let ritualOverlay;
  let sidePanel;
  let zenMode;
  let sceneRenderer;
  let rpgPanel;
  let presetsBar;

  function isModalOrPopoverOpen() {
    return Boolean(
      (ritualOverlay && ritualOverlay.isOpen()) ||
      (themeStudio && themeStudio.isOpen()) ||
      (statsModal && statsModal.isOpen()) ||
      (tagManager && tagManager.isOpen()) ||
      (audioPopover && audioPopover.isOpen()) ||
      (controls && controls.isPopoverOpen())
    );
  }

  function isAnyOverlayOpen() {
    return isModalOrPopoverOpen() || Boolean(sidePanel && sidePanel.isBlockingOverlay());
  }

  function isClockOrTimerRunning() {
    return timerState.status === 'running' || timerState.status === 'break' || timerState.mode === 'clock';
  }

  zenMode = createZenModeController({
    rootEl,
    isTimerActive: isClockOrTimerRunning,
    isOverlayOpen: isAnyOverlayOpen,
    isEnabled: () => prefs.zenModeEnabled,
    idleDelayMs: 3500,
  });

  const wakeLock = createWakeLockManager({
    onStatusChange: ({ supported, enabled, active }) => {
      wakeLockBtn.classList.toggle('is-active', Boolean(enabled && active));
      wakeLockBtn.setAttribute('aria-pressed', String(Boolean(enabled)));
      if (!supported) {
        wakeLockBtn.title = t('nav.wakeLockUnsupported');
      } else if (enabled && active) {
        wakeLockBtn.title = t('nav.wakeLockActive');
      } else {
        wakeLockBtn.title = t('nav.wakeLock');
      }
    },
  });

  function persistPrefs() {
    savePrefs(prefs);
  }

  let lastDailyGoalKey = '';
  let lastPresetsBarKey = '';

  function getCurrentSnapshot(now = Date.now()) {
    return timerState.mode === 'clock'
      ? computeClockModeSnapshot(now, { format: prefs.clockFormat, lang: i18n.getLang() })
      : computeSnapshot(timerState, now);
  }

  function persistGamification(next) {
    gamificationState = next;
    saveGamification(gamificationState);
    if (rpgPanel) rpgPanel.render();
    if (sceneRenderer) sceneRenderer.render(timerState, getCurrentSnapshot());
    if (statsModal) statsModal.refreshIfOpen();
  }

  function runHabitRollover({ silent = false } = {}) {
    const today = localDateKey();
    if (gamificationState.lastHabitRolloverDateKey === today) return;
    const roll = rolloverDailyHabits(gamificationState, today);
    persistGamification(roll.nextState);
    if (!silent) {
      if (roll.revived) {
        toast.show(t('toast.hpRevived'));
      } else if (roll.hpPenalty > 0) {
        toast.show(t('toast.hpPenalty', { hp: roll.hpPenalty }));
      }
    }
  }

  function getTodayFocusMs(snapshot = null) {
    const today = localDateKey();
    let savedTodayMs = 0;
    for (const s of sessions) {
      if (s.dateKey === today) savedTodayMs += s.focusMs || 0;
    }
    const inFocusPhase =
      timerState.mode !== 'clock' &&
      timerState.status !== 'idle' &&
      (timerState.mode !== 'pomodoro' || timerState.pomodoroPhase === 'focus');
    const liveMs = inFocusPhase && snapshot ? snapshot.liveFocusMs || 0 : 0;
    return savedTodayMs + liveMs;
  }

  function renderDailyGoal(snapshot = null, force = false) {
    if (!prefs.dailyGoalEnabled || timerState.mode === 'clock') {
      if (!dailyGoalStripEl.hidden) dailyGoalStripEl.hidden = true;
      lastDailyGoalKey = '';
      return;
    }
    dailyGoalStripEl.hidden = false;
    const todayMs = getTodayFocusMs(snapshot);
    const goalMin = prefs.dailyGoalMin || 120;
    const currentMin = Math.floor(todayMs / 60_000);
    const cacheKey = `${currentMin}|${goalMin}|${prefs.lang}`;
    if (!force && cacheKey === lastDailyGoalKey) return;
    lastDailyGoalKey = cacheKey;

    const targetMs = goalMin * 60_000;
    const pct = Math.min(100, Math.round((todayMs / Math.max(1, targetMs)) * 100));
    dailyGoalLabelEl.textContent = t('goal.label', {
      current: formatDurationCompact(currentMin * 60_000),
      target: formatDurationCompact(targetMs),
    });
    dailyGoalFillEl.style.width = `${pct}%`;
    dailyGoalStripEl.classList.toggle('is-complete', todayMs >= targetMs);
  }

  function syncPresetsBarIfNeeded(force = false) {
    if (!presetsBar) return;
    const key = `${timerState.status}|${timerState.mode}|${prefs.lang}`;
    if (force || key !== lastPresetsBarKey) {
      lastPresetsBarKey = key;
      presetsBar.render();
    }
  }

  async function recordFocusCompletion(completedRecord) {
    const slices = splitSessionAcrossMidnight(completedRecord);
    await bulkPutSessions(slices);
    sessions = await getAllSessions();

    const awardRes = awardFocusSession(gamificationState, {
      focusMs: completedRecord.focusMs,
      completedTarget: completedRecord.completedTarget,
      dateKey: completedRecord.dateKey,
      tagId: completedRecord.tagId,
      sceneEnabled: prefs.gamifiedSceneEnabled,
    });
    let nextGam = awardRes.nextState;

    const todayKey = localDateKey();
    let todayFocusMs = 0;
    for (const s of sessions) {
      if (s.dateKey === todayKey) todayFocusMs += s.focusMs || 0;
    }

    const goalRes = prefs.dailyGoalEnabled
      ? checkAndAwardDailyGoalBonus(nextGam, {
          todayFocusMs,
          dailyGoalMin: prefs.dailyGoalMin,
          todayKey,
        })
      : { nextState: nextGam, awarded: false, xpGained: 0, coinsGained: 0, leveledUp: false };
    nextGam = goalRes.nextState;

    if (sceneRenderer) sceneRenderer.flashCompleted();
    persistGamification(nextGam);
    renderDailyGoal(null, true);
    statsModal.refreshIfOpen();

    const toastParts = [
      t('toast.sessionSaved', {
        duration: formatDurationCompact(completedRecord.focusMs),
      }),
    ];
    if (prefs.rpgSystemEnabled || prefs.gamifiedSceneEnabled) {
      const totalXp = awardRes.rewardSummary.xpGained + (goalRes.awarded ? goalRes.xpGained : 0);
      const totalCoins = awardRes.rewardSummary.coinsGained + (goalRes.awarded ? goalRes.coinsGained : 0);
      toastParts.push(t('toast.xpEarned', { xp: totalXp, coins: totalCoins }));
    }
    if (goalRes.awarded) {
      toastParts.push(t('goal.reached'));
    }
    if (goalRes.leveledUp || awardRes.rewardSummary.leveledUp) {
      toastParts.push(
        t('toast.levelUp', {
          level: goalRes.awarded ? goalRes.newLevel : awardRes.rewardSummary.newLevel,
        })
      );
    }
    if (awardRes.rewardSummary.lootDrop) {
      const drop = awardRes.rewardSummary.lootDrop;
      const itemLabel = drop.type === 'accessory'
        ? t(`accessory.${drop.id}`)
        : drop.type === 'title'
          ? t(`title.${drop.id}`)
          : `+${drop.amount} ✨`;
      toastParts.push(t('toast.lootDrop', { item: itemLabel }));
    }
    toast.show(toastParts.join(' · '));
  }

  function applyVisualPrefs() {
    rootEl.setAttribute('data-theme', prefs.theme);
    rootEl.setAttribute('data-clock-style', prefs.clockStyle);
    rootEl.setAttribute('data-hide-seconds', String(Boolean(prefs.hideSeconds)));
    rootEl.setAttribute('data-scene-enabled', String(Boolean(prefs.gamifiedSceneEnabled)));
    rootEl.setAttribute('data-scene-size', prefs.gamifiedSceneSize === 'compact' ? 'compact' : 'wide');
    if (sceneToggleBtn) {
      sceneToggleBtn.classList.toggle('is-active', Boolean(prefs.gamifiedSceneEnabled));
      sceneToggleBtn.setAttribute('aria-pressed', String(Boolean(prefs.gamifiedSceneEnabled)));
    }
    rootEl.style.setProperty('--bg-blur', `${prefs.bgBlur}px`);
    rootEl.style.setProperty('--bg-dim', (prefs.bgDim / 100).toFixed(2));
    oledShift.setEnabled(prefs.oledShiftEnabled);

    const meta = THEME_META[prefs.theme] || THEME_META.bento;
    if (metaThemeColor) {
      metaThemeColor.setAttribute('content', prefs.useCustomBg ? '#0a0c10' : meta.metaColor);
    }

    const activeBg = prefs.useCustomBg
      ? backgrounds.find((b) => b.id === prefs.activeBgId)
      : null;

    if (activeBg && activeBg.blob) {
      if (activeBgObjectUrl) URL.revokeObjectURL(activeBgObjectUrl);
      activeBgObjectUrl = URL.createObjectURL(activeBg.blob);
      customBgLayer.style.backgroundImage = `url("${activeBgObjectUrl}")`;
      rootEl.setAttribute('data-custom-bg', 'true');
    } else {
      if (activeBgObjectUrl) {
        URL.revokeObjectURL(activeBgObjectUrl);
        activeBgObjectUrl = null;
      }
      customBgLayer.style.backgroundImage = '';
      rootEl.setAttribute('data-custom-bg', 'false');
    }
  }

  function updateDocumentTitle(snapshot) {
    const timeStr = prefs.hideSeconds
      ? snapshot.formatted.clockTextNoSec
      : snapshot.formatted.clockText;

    if (timerState.mode === 'clock') {
      const suffix = snapshot.ampm ? ` ${snapshot.ampm}` : '';
      document.title = t('app.titleClock', { time: `${timeStr}${suffix}` });
    } else if (timerState.status === 'idle') {
      document.title = t('app.titleIdle');
    } else if (timerState.status === 'break') {
      document.title = t('app.titleBreak', { time: timeStr });
    } else if (timerState.mode === 'pomodoro' && timerState.pomodoroPhase !== 'focus') {
      document.title = t('app.titlePomodoroBreak', { time: timeStr });
    } else {
      document.title = t('app.titleRunning', { time: timeStr });
    }
  }

  function renderFrame({ animateFlip = false } = {}) {
    runHabitRollover({ silent: false });
    const now = Date.now();
    const isClockMode = timerState.mode === 'clock';
    const snapshot = getCurrentSnapshot(now);

    if (!isClockMode && snapshot.isOvertimeComplete) {
      handleNaturalCompletion(now);
      return;
    }

    const subLabel = controls.render(snapshot);
    clockRenderer.render(snapshot, {
      animateFlip,
      subLabel,
      hideSeconds: prefs.hideSeconds,
      clockStyle: prefs.clockStyle,
      minUnitLabel: t('clock.minUnit'),
    });
    if (sceneRenderer) sceneRenderer.render(timerState, snapshot);
    renderDailyGoal(snapshot);
    syncPresetsBarIfNeeded(false);
    updateDocumentTitle(snapshot);
  }

  let completingLock = false;
  async function handleNaturalCompletion(now = Date.now()) {
    if (completingLock) return;
    completingLock = true;
    try {
      const wasRestPhase = timerState.mode === 'pomodoro' && timerState.pomodoroPhase !== 'focus';
      const activeTag = prefs.tags.find((tg) => tg.id === timerState.tagId);
      const tagSnapshot = activeTag
        ? { id: activeTag.id, name: resolveTagDisplayName(activeTag, t), color: activeTag.color }
        : null;

      const result = completeOrFinishSession(timerState, now, {
        naturalCompletion: true,
        tagSnapshot,
      });

      timerState = result.nextState;
      saveActiveSession(timerState);
      await wakeLock.sync(isClockOrTimerRunning());
      zenMode.sync();

      if (prefs.chimeEnabled) {
        audioEngine.playChime(wasRestPhase ? 'break' : 'focus');
      }

      if (result.completedRecord) {
        await recordFocusCompletion(result.completedRecord);
      } else if (result.completionKind === 'pomodoroBreak') {
        toast.show(t('toast.pomodoroBreakDone'));
      }

      renderFrame({ animateFlip: false });
      syncPresetsBarIfNeeded(true);
    } finally {
      completingLock = false;
    }
  }

  async function resetCurrentBlock({ showToast = true } = {}) {
    if (timerState.status === 'idle' || timerState.mode === 'clock') return;
    timerState = discardSession(timerState);
    saveActiveSession(timerState);
    await wakeLock.sync(false);
    zenMode.sync();
    renderFrame({ animateFlip: false });
    syncPresetsBarIfNeeded(true);
    if (showToast) toast.show(t('toast.blockReset'));
  }

  function syncFullscreenButton() {
    const isFs = Boolean(document.fullscreenElement);
    fullscreenBtn.classList.toggle('is-active', isFs);
    fullscreenBtn.setAttribute('aria-pressed', String(isFs));
    iconFsEnter.hidden = isFs;
    iconFsExit.hidden = !isFs;
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        if (typeof rootEl.requestFullscreen !== 'function') {
          toast.show(t('toast.fullscreenUnsupported'));
          return;
        }
        await rootEl.requestFullscreen();
      } else if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      }
    } catch {
      toast.show(t('toast.fullscreenUnsupported'));
    }
  }

  fullscreenBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenButton);

  // Build UI controllers
  ritualOverlay = createRitualOverlay({
    t,
    onOverlayToggle: () => zenMode.sync(),
  });

  sidePanel = createSidePanel({
    t,
    getPrefs: () => prefs,
    onTogglePin: () => {
      prefs = { ...prefs, sidePanelPinned: !prefs.sidePanelPinned };
      persistPrefs();
    },
    onToast: (msg) => toast.show(msg),
    onTaskXpClaim: (task) => {
      if (!prefs.rpgSystemEnabled) return;
      const diff = TASK_DIFFICULTIES[task.difficulty || 'medium'] || TASK_DIFFICULTIES.medium;
      const res = applyXpAndCoins(gamificationState, {
        xpDelta: diff.xp,
        coinsDelta: diff.coins,
        hpDelta: gamificationState.philosophy === 'challenge' ? 4 : 0,
      });
      persistGamification(res.nextState);
      const parts = [t('toast.xpEarned', { xp: diff.xp, coins: diff.coins })];
      if (res.leveledUp) {
        parts.push(t('toast.levelUp', { level: res.newLevel }));
      }
      toast.show(parts.join(' · '));
    },
    onTasksChange: () => {
      if (rpgPanel) rpgPanel.render();
    },
    onPanelToggle: () => zenMode.sync(),
  });

  sceneRenderer = createSceneRenderer({
    t,
    getPrefs: () => prefs,
    getGamification: () => gamificationState,
    onSelectScene: (sceneId) => {
      persistGamification({ ...gamificationState, activeScene: sceneId });
    },
    onCycleOption: () => {
      const g = gamificationState;
      if (g.activeScene === 'botany') {
        const pool = PLANT_SPECIES.filter((s) => g.unlockedItems.includes(`species:${s.id}`));
        const activePool = pool.length > 0 ? pool : [PLANT_SPECIES[0]];
        const idx = activePool.findIndex((s) => s.id === g.selectedSpecies);
        const nextSp = activePool[(idx + 1) % activePool.length];
        persistGamification({ ...g, selectedSpecies: nextSp.id });
      } else if (g.activeScene === 'expedition') {
        const pool = EXPEDITION_BIOMES.filter((b) => g.unlockedItems.includes(`biome:${b.id}`));
        const activePool = pool.length > 0 ? pool : [EXPEDITION_BIOMES[0]];
        const idx = activePool.findIndex((b) => b.id === g.selectedBiome);
        const nextBiome = activePool[(idx + 1) % activePool.length];
        persistGamification({ ...g, selectedBiome: nextBiome.id });
      } else if (g.activeScene === 'companion') {
        const actIdx = COMPANION_ACTIVITIES.indexOf(g.companionActivity);
        const nextAct = COMPANION_ACTIVITIES[(actIdx + 1) % COMPANION_ACTIVITIES.length];
        persistGamification({ ...g, companionActivity: nextAct });
      }
    },
    onToggleSize: () => {
      const nextSize = prefs.gamifiedSceneSize === 'compact' ? 'wide' : 'compact';
      prefs = { ...prefs, gamifiedSceneSize: nextSize };
      persistPrefs();
      applyVisualPrefs();
      themeStudio.refreshIfOpen();
      renderFrame({ animateFlip: false });
    },
  });

  rpgPanel = createRpgPanel({
    t,
    getPrefs: () => prefs,
    getGamification: () => gamificationState,
    getTasks: () => sidePanel.getTasks(),
    getStreak: () => computeStats(sessions, prefs.tags).currentStreak,
    onAddHabit: (name) => {
      const clean = String(name || '').trim().slice(0, 64);
      if (!clean) return;
      const habit = {
        id: `hab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        streak: 0,
        completedToday: false,
        lastCompletedDateKey: null,
      };
      persistGamification({
        ...gamificationState,
        habits: [...gamificationState.habits, habit],
      });
    },
    onCompleteHabit: (habitId) => {
      const res = toggleHabitComplete(gamificationState, habitId, localDateKey());
      if (!res.awarded) return;
      persistGamification(res.nextState);
      const parts = [t('toast.xpEarned', { xp: res.xpGained, coins: res.coinsGained })];
      if (res.leveledUp) {
        parts.push(t('toast.levelUp', { level: res.newLevel }));
      }
      toast.show(parts.join(' · '));
    },
    onDeleteHabit: (habitId) => {
      persistGamification({
        ...gamificationState,
        habits: gamificationState.habits.filter((h) => h.id !== habitId),
      });
    },
    onAddMission: (text, diff) => sidePanel.addTask(text, diff),
    onToggleMission: (id, done) => sidePanel.toggleTask(id, done),
    onFocusMission: (id) => sidePanel.focusTask(id),
    onDeleteMission: (id) => sidePanel.deleteTask(id),
    onBuyItem: (key, cost) => {
      const res = purchaseCatalogItem(gamificationState, key, cost);
      if (!res.ok) {
        toast.show(t('rpg.notEnoughCoins'));
        return;
      }
      const [cat, id] = String(key).split(':');
      const nextEquipped = cat && id ? equipCatalogItem(res.nextState, cat, id) : res.nextState;
      persistGamification(nextEquipped);
    },
    onEquipItem: (cat, id) => {
      persistGamification(equipCatalogItem(gamificationState, cat, id));
    },
    onCreateRealReward: ({ name, cost }) => {
      const clean = String(name || '').trim().slice(0, 64);
      if (!clean) return;
      const safeCost = Math.max(1, Math.min(10000, Math.round(Number(cost) || 50)));
      const reward = {
        id: `rew-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        cost: safeCost,
        redeemedCount: 0,
      };
      persistGamification({
        ...gamificationState,
        realRewards: [...gamificationState.realRewards, reward],
      });
    },
    onRedeemRealReward: (id) => {
      const res = redeemRealReward(gamificationState, id);
      if (!res.ok) {
        toast.show(t('rpg.notEnoughCoins'));
        return;
      }
      persistGamification(res.nextState);
      toast.show(t('toast.rewardRedeemed', { name: res.reward.name, cost: res.reward.cost }));
    },
    onDeleteRealReward: (id) => {
      persistGamification({
        ...gamificationState,
        realRewards: gamificationState.realRewards.filter((r) => r.id !== id),
      });
    },
  });

  presetsBar = createPresetsBar({
    t,
    getPrefs: () => prefs,
    getState: () => timerState,
    getPresets: () => presets,
    onApplyPreset: (id) => {
      const preset = presets.find((p) => p.id === id);
      if (!preset || timerState.status !== 'idle') return;
      const validTagId = prefs.tags.some((tg) => tg.id === preset.tagId) ? preset.tagId : prefs.activeTagId;
      prefs = {
        ...prefs,
        mode: preset.mode,
        timerConfig: preset.timerConfig,
        activeTagId: validTagId,
        audioTrack: preset.audioTrack || 'none',
      };
      persistPrefs();
      if (preset.speciesId && gamificationState.unlockedItems.includes(`species:${preset.speciesId}`)) {
        persistGamification({ ...gamificationState, selectedSpecies: preset.speciesId });
      }
      timerState = createInitialState(prefs.timerConfig, prefs.activeTagId, prefs.mode);
      audioEngine.syncSettings({
        track: prefs.audioTrack,
        volume: prefs.audioVolume,
        isMuted: prefs.audioMuted,
      });
      audioPopover.syncQuickControls();
      tagManager.syncActivePill();
      controls.refreshPopoverIfOpen();
      themeStudio.refreshIfOpen();
      renderFrame({ animateFlip: false });
      syncPresetsBarIfNeeded(true);
      toast.show(t('presets.applied', { name: preset.name }));
    },
    onSaveCurrentAsPreset: (name) => {
      const item = {
        id: `pre-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        mode: timerState.mode === 'clock' ? 'pomodoro' : timerState.mode,
        timerConfig: { ...timerState.config },
        tagId: prefs.activeTagId,
        speciesId: gamificationState.selectedSpecies,
        audioTrack: prefs.audioTrack,
      };
      const res = addPreset(presets, item);
      if (!res.ok) {
        toast.show(t('presets.limitReached'));
        return;
      }
      presets = res.presets;
      savePresets(presets);
      syncPresetsBarIfNeeded(true);
      toast.show(t('presets.saved', { name: item.name }));
    },
    onDeletePreset: (id) => {
      presets = removePreset(presets, id);
      savePresets(presets);
      syncPresetsBarIfNeeded(true);
    },
    onErrorToast: (msg) => toast.show(msg),
  });

  controls = createControlsController({
    t,
    getState: () => timerState,
    getPrefs: () => prefs,
    onSelectMode: async (mode) => {
      timerState = setMode(timerState, mode);
      prefs = { ...prefs, mode: timerState.mode };
      persistPrefs();
      renderFrame({ animateFlip: false });
      syncPresetsBarIfNeeded(true);
      await wakeLock.sync(isClockOrTimerRunning());
      zenMode.sync();
      if (timerState.mode === 'clock') startTickLoop();
    },
    onSelectPomodoroPhase: (phase) => {
      timerState = setPomodoroPhase(timerState, phase);
      renderFrame({ animateFlip: false });
    },
    onUpdateConfig: (partial) => {
      timerState = updateConfig(timerState, partial);
      prefs = { ...prefs, timerConfig: timerState.config };
      persistPrefs();
      renderFrame({ animateFlip: false });
    },
    onStart: async () => {
      if (timerState.mode === 'clock') return;
      const isPomodoroRest = timerState.mode === 'pomodoro' && timerState.pomodoroPhase !== 'focus';
      if (prefs.ritualEnabled && !isPomodoroRest) {
        const proceed = await ritualOverlay.run({
          seconds: prefs.ritualDurationSec,
          customPhrase: prefs.ritualPhrase,
        });
        if (!proceed) return;
      }

      timerState = { ...timerState, tagId: prefs.activeTagId };
      timerState = startSession(timerState, Date.now());
      saveActiveSession(timerState);

      if (prefs.audioTrack !== 'none') {
        audioEngine.syncSettings({
          track: prefs.audioTrack,
          volume: prefs.audioVolume,
          isMuted: prefs.audioMuted,
        });
      }

      await wakeLock.sync(true);
      zenMode.sync();
      renderFrame({ animateFlip: false });
      syncPresetsBarIfNeeded(true);
      startTickLoop();
    },
    onTakeBreak: () => {
      timerState = takeBreak(timerState, Date.now());
      saveActiveSession(timerState);
      zenMode.sync();
      renderFrame({ animateFlip: false });
    },
    onResume: () => {
      timerState = resumeFocus(timerState, Date.now());
      saveActiveSession(timerState);
      zenMode.sync();
      renderFrame({ animateFlip: false });
    },
    onFinish: async () => {
      const activeTag = prefs.tags.find((tg) => tg.id === timerState.tagId);
      const tagSnapshot = activeTag
        ? { id: activeTag.id, name: resolveTagDisplayName(activeTag, t), color: activeTag.color }
        : null;

      const result = completeOrFinishSession(timerState, Date.now(), {
        naturalCompletion: false,
        tagSnapshot,
      });

      timerState = result.nextState;
      saveActiveSession(timerState);
      await wakeLock.sync(false);
      zenMode.sync();

      if (result.completedRecord) {
        await recordFocusCompletion(result.completedRecord);
      } else {
        toast.show(t('toast.sessionTooShort'));
      }

      renderFrame({ animateFlip: false });
      syncPresetsBarIfNeeded(true);
    },
    onDiscard: () => resetCurrentBlock({ showToast: false }),
    onSkipPomodoroPhase: async () => {
      const nextCycle = timerState.pomodoroPhase === 'longBreak'
        ? 1
        : timerState.pomodoroCycle >= timerState.config.pomodoroCyclesBeforeLong
          ? 1
          : timerState.pomodoroCycle + 1;
      timerState = {
        ...setPomodoroPhase(timerState, 'focus'),
        pomodoroCycle: nextCycle,
      };
      saveActiveSession(timerState);
      await wakeLock.sync(false);
      zenMode.sync();
      renderFrame({ animateFlip: false });
      syncPresetsBarIfNeeded(true);
    },
    onToggleRitual: () => {
      prefs = { ...prefs, ritualEnabled: !prefs.ritualEnabled };
      persistPrefs();
      renderFrame({ animateFlip: false });
    },
    onToggleClockFormat: () => {
      prefs = { ...prefs, clockFormat: prefs.clockFormat === '12h' ? '24h' : '12h' };
      persistPrefs();
      themeStudio.refreshIfOpen();
      renderFrame({ animateFlip: false });
    },
    onToggleHideSeconds: () => {
      prefs = { ...prefs, hideSeconds: !prefs.hideSeconds };
      persistPrefs();
      applyVisualPrefs();
      themeStudio.refreshIfOpen();
      renderFrame({ animateFlip: false });
    },
    onToggleOledShift: () => {
      prefs = { ...prefs, oledShiftEnabled: !prefs.oledShiftEnabled };
      persistPrefs();
      applyVisualPrefs();
      themeStudio.refreshIfOpen();
      renderFrame({ animateFlip: false });
    },
    onPopoverToggle: () => zenMode.sync(),
  });

  themeStudio = createThemeStudio({
    t,
    getPrefs: () => prefs,
    getGamification: () => gamificationState,
    getBackgrounds: () => backgrounds,
    onSelectTheme: (themeId) => {
      prefs = { ...prefs, theme: themeId, useCustomBg: false };
      persistPrefs();
      applyVisualPrefs();
    },
    onSelectClockStyle: (clockStyle) => {
      prefs = { ...prefs, clockStyle };
      persistPrefs();
      applyVisualPrefs();
      renderFrame({ animateFlip: false });
    },
    onUploadBgFile: async (file) => {
      try {
        const compressed = await compressImageFile(file);
        const entry = {
          id: `bg-${Date.now().toString(36)}`,
          name: file.name || 'wallpaper',
          blob: compressed,
          mimeType: compressed.type || file.type || 'image/jpeg',
          createdAt: Date.now(),
        };
        await saveBackground(entry);
        backgrounds = await getAllBackgrounds();
        while (backgrounds.length > 4) {
          const oldest = backgrounds.pop();
          if (oldest) await deleteBackground(oldest.id);
        }
        prefs = { ...prefs, useCustomBg: true, activeBgId: entry.id };
        persistPrefs();
        applyVisualPrefs();
        toast.show(t('toast.bgSaved'));
      } catch {
        toast.show(t('toast.bgError'));
      }
    },
    onSelectCustomBg: async (bgId) => {
      prefs = { ...prefs, useCustomBg: true, activeBgId: bgId };
      persistPrefs();
      applyVisualPrefs();
    },
    onDisableCustomBg: () => {
      prefs = { ...prefs, useCustomBg: false };
      persistPrefs();
      applyVisualPrefs();
    },
    onDeleteCustomBg: async (bgId) => {
      await deleteBackground(bgId);
      backgrounds = await getAllBackgrounds();
      if (prefs.activeBgId === bgId) {
        prefs = {
          ...prefs,
          activeBgId: backgrounds[0]?.id || null,
          useCustomBg: Boolean(backgrounds[0] && prefs.useCustomBg),
        };
        persistPrefs();
        applyVisualPrefs();
      }
    },
    onUpdateBlurDim: (partial) => {
      prefs = { ...prefs, ...partial };
      persistPrefs();
      applyVisualPrefs();
    },
    onUpdateBehavior: (partial) => {
      const nextSec = partial.ritualDurationSec !== undefined
        ? Math.max(3, Math.min(60, Math.round(Number(partial.ritualDurationSec) || 10)))
        : prefs.ritualDurationSec;
      const nextGoalMin = partial.dailyGoalMin !== undefined
        ? Math.max(15, Math.min(720, Math.round(Number(partial.dailyGoalMin) || 120)))
        : prefs.dailyGoalMin;
      prefs = {
        ...prefs,
        ...partial,
        ritualDurationSec: nextSec,
        dailyGoalMin: nextGoalMin,
      };
      persistPrefs();
      applyVisualPrefs();
      audioPopover.refreshIfOpen();
      sidePanel.refreshLang();
      rpgPanel.render();
      renderDailyGoal(null, true);
      zenMode.sync();
      renderFrame({ animateFlip: false });
    },
    onUpdateGamification: (partial) => {
      const next = { ...gamificationState, ...partial };
      if (next.philosophy === 'compassionate') {
        next.hp = next.maxHp;
      }
      persistGamification(next);
    },
    onModalToggle: () => zenMode.sync(),
  });

  function toggleAudioMute() {
    prefs = { ...prefs, audioMuted: !prefs.audioMuted };
    persistPrefs();
    audioEngine.setMuted(prefs.audioMuted);
    audioPopover.refreshIfOpen();
  }

  audioPopover = createAudioPopover({
    t,
    getPrefs: () => prefs,
    onSelectTrack: (track) => {
      prefs = { ...prefs, audioTrack: track };
      if (track !== 'none' && prefs.audioMuted) {
        prefs.audioMuted = false;
      }
      persistPrefs();
      audioEngine.syncSettings({
        track: prefs.audioTrack,
        volume: prefs.audioVolume,
        isMuted: prefs.audioMuted,
      });
      audioPopover.syncQuickControls();
    },
    onVolumeChange: (vol) => {
      prefs = { ...prefs, audioVolume: vol };
      persistPrefs();
      audioEngine.setVolume(vol);
    },
    onToggleMute: toggleAudioMute,
    onToggleChime: (enabled) => {
      prefs = { ...prefs, chimeEnabled: enabled };
      persistPrefs();
    },
    onToggleFlipSound: (enabled) => {
      prefs = { ...prefs, flipSoundEnabled: enabled };
      persistPrefs();
      themeStudio.refreshIfOpen();
      if (enabled && !prefs.audioMuted) audioEngine.playFlipClick();
    },
    onTestFlip: () => {
      audioEngine.playFlipClick();
    },
    onTestChime: () => {
      audioEngine.playChime('focus');
    },
    onPopoverToggle: () => zenMode.sync(),
  });

  tagManager = createTagManager({
    t,
    getPrefs: () => prefs,
    onSelectTag: (tagId) => {
      prefs = { ...prefs, activeTagId: tagId };
      timerState = { ...timerState, tagId };
      if (timerState.status !== 'idle') saveActiveSession(timerState);
      persistPrefs();
      statsModal.refreshIfOpen();
    },
    onCreateTag: ({ name, color }) => {
      const id = `tag-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const nextTag = { id, name, color, isDefault: false };
      prefs = {
        ...prefs,
        tags: [...prefs.tags, nextTag],
        activeTagId: id,
      };
      timerState = { ...timerState, tagId: id };
      persistPrefs();
      syncPresetsBarIfNeeded(true);
    },
    onUpdateTag: (tagId, { name, color }) => {
      prefs = {
        ...prefs,
        tags: prefs.tags.map((tg) =>
          tg.id === tagId ? { ...tg, name, color, isDefault: false } : tg
        ),
      };
      persistPrefs();
      statsModal.refreshIfOpen();
      syncPresetsBarIfNeeded(true);
    },
    onDeleteTag: (tagId) => {
      const remaining = prefs.tags.filter((tg) => tg.id !== tagId);
      if (remaining.length === 0) return;
      const nextActive = prefs.activeTagId === tagId ? remaining[0].id : prefs.activeTagId;
      prefs = { ...prefs, tags: remaining, activeTagId: nextActive };
      timerState = { ...timerState, tagId: nextActive };
      persistPrefs();
      statsModal.refreshIfOpen();
      syncPresetsBarIfNeeded(true);
    },
    onErrorToast: (msg) => toast.show(msg),
    onModalToggle: () => zenMode.sync(),
  });

  statsModal = createStatsModal({
    t,
    getPrefs: () => prefs,
    getSessions: () => sessions,
    getGamification: () => gamificationState,
    onDeleteSession: async (sessionId) => {
      await deleteSession(sessionId);
      sessions = await getAllSessions();
      renderDailyGoal(null, true);
      rpgPanel.render();
    },
    onUpdateSessionTag: async (sessionId, newTagId) => {
      const tag = prefs.tags.find((tg) => tg.id === newTagId);
      if (!tag) return;
      await updateSessionTag(sessionId, {
        tagId: tag.id,
        tagName: resolveTagDisplayName(tag, t),
        tagColor: tag.color,
      });
      sessions = await getAllSessions();
      renderDailyGoal(null, true);
      toast.show(t('stats.tagUpdated'));
    },
    onExportBackup: () => {
      const { notes, tasks } = sidePanel.getData();
      const payload = buildBackupPayload({
        prefs,
        sessions,
        notes,
        tasks,
        gamification: gamificationState,
        presets,
      });
      exportBackupFile(payload);
      toast.show(t('toast.exportSuccess'));
    },
    onImportBackupFile: async (file) => {
      try {
        const text = await file.text();
        const res = validateAndParseBackup(text);
        if (!res.ok) {
          toast.show(t('toast.importError'));
          return;
        }

        const existingIds = new Set(sessions.map((s) => s.id));
        const newCount = res.data.sessions.filter((s) => !existingIds.has(s.id)).length;
        await bulkPutSessions(res.data.sessions);
        sessions = await getAllSessions();

        if (res.data.hasNotes || res.data.hasTasks) {
          sidePanel.restoreData({
            nextNotes: res.data.hasNotes ? res.data.notes : undefined,
            nextTasks: res.data.hasTasks ? res.data.tasks : undefined,
          });
        }

        if (res.data.hasGamification && res.data.gamification) {
          gamificationState = res.data.gamification;
          saveGamification(gamificationState);
        }

        if (res.data.hasPresets) {
          presets = res.data.presets;
          savePresets(presets);
        }

        if (res.data.preferences) {
          const mergedTags = res.data.tags.length > 0 ? res.data.tags : res.data.preferences.tags;
          prefs = {
            ...prefs,
            ...res.data.preferences,
            tags: mergedTags,
            useCustomBg: prefs.useCustomBg,
            activeBgId: prefs.activeBgId,
          };
          persistPrefs();
          i18n.setLang(prefs.lang);
          langToggleLabel.textContent = prefs.lang.toUpperCase();
          applyVisualPrefs();
          tagManager.syncActivePill();
          if (timerState.status === 'idle') {
            timerState = createInitialState(prefs.timerConfig, prefs.activeTagId, prefs.mode);
          }
        }

        sidePanel.refreshLang();
        rpgPanel.render();
        renderDailyGoal(null, true);
        syncPresetsBarIfNeeded(true);
        themeStudio.refreshIfOpen();
        renderFrame({ animateFlip: false });

        toast.show(t('toast.importSuccess', { added: newCount }));
      } catch {
        toast.show(t('toast.importError'));
      }
    },
    onClearHistory: async () => {
      await clearSessions();
      sessions = [];
      renderDailyGoal(null, true);
      rpgPanel.render();
      toast.show(t('toast.historyCleared'));
    },
    onModalToggle: () => zenMode.sync(),
  });

  // Top-bar language toggle
  function updateLangUI() {
    i18n.applyToDOM();
    langToggleLabel.textContent = i18n.getLang().toUpperCase();
    tagManager.refreshIfOpen();
    controls.refreshPopoverIfOpen();
    themeStudio.refreshIfOpen();
    audioPopover.refreshIfOpen();
    statsModal.refreshIfOpen();
    sidePanel.refreshLang();
    rpgPanel.render();
    renderDailyGoal(null, true);
    syncPresetsBarIfNeeded(true);
    renderFrame({ animateFlip: false });
  }

  langToggleBtn.addEventListener('click', () => {
    const next = i18n.getLang() === 'es' ? 'en' : 'es';
    i18n.setLang(next);
    prefs = { ...prefs, lang: next };
    persistPrefs();
    updateLangUI();
    toast.show(t('toast.langSwitched'));
  });

  if (sceneToggleBtn) {
    sceneToggleBtn.addEventListener('click', () => {
      prefs = { ...prefs, gamifiedSceneEnabled: !prefs.gamifiedSceneEnabled };
      persistPrefs();
      applyVisualPrefs();
      themeStudio.refreshIfOpen();
      renderFrame({ animateFlip: false });
    });
  }

  // Top-bar Wake Lock button
  wakeLockBtn.addEventListener('click', async () => {
    if (!wakeLock.isSupported()) {
      toast.show(t('nav.wakeLockUnsupported'));
      return;
    }
    const nextEnabled = !prefs.wakeLockEnabled;
    prefs = { ...prefs, wakeLockEnabled: nextEnabled };
    persistPrefs();

    const isTimerActive = isClockOrTimerRunning();
    const acquired = await wakeLock.setEnabled(nextEnabled, isTimerActive);
    if (nextEnabled) {
      toast.show(acquired || !isTimerActive ? t('toast.wakeLockOn') : t('toast.wakeLockError'));
    } else {
      toast.show(t('toast.wakeLockOff'));
    }
  });

  // Optional PWA Install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.hidden = false;
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.hidden = true;
  });

  window.addEventListener('appinstalled', () => {
    installBtn.hidden = true;
    deferredInstallPrompt = null;
  });

  function isEditableTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(target.isContentEditable);
  }

  // Keyboard shortcuts (Space, R, N, F, M, Escape) — strictly ignored when typing in inputs/textareas
  document.addEventListener('keydown', (e) => {
    if (isEditableTarget(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Escape') {
      controls.closeConfigPopover();
      audioPopover.close();
      tagManager.close();
      themeStudio.close();
      statsModal.close();
      if (sidePanel.isBlockingOverlay()) sidePanel.close();
      return;
    }

    if (isModalOrPopoverOpen()) return;

    const lower = e.key.toLowerCase();

    if (e.code === 'Space') {
      if (sidePanel.isBlockingOverlay() || timerState.mode === 'clock') return;
      e.preventDefault();
      if (timerState.status === 'idle') document.getElementById('btn-start-session').click();
      else if (timerState.status === 'running') document.getElementById('btn-take-break').click();
      else if (timerState.status === 'break') document.getElementById('btn-resume-session').click();
    } else if (lower === 'r') {
      if (sidePanel.isBlockingOverlay() || timerState.mode === 'clock' || timerState.status === 'idle') return;
      e.preventDefault();
      resetCurrentBlock({ showToast: true });
    } else if (lower === 'n') {
      e.preventDefault();
      sidePanel.toggle();
    } else if (lower === 'f') {
      e.preventDefault();
      toggleFullscreen();
    } else if (lower === 'm') {
      e.preventDefault();
      toggleAudioMute();
      toast.show(prefs.audioMuted ? t('toast.audioMuted') : t('toast.audioUnmuted'));
    }
  });

  // Hybrid Anti-Freeze Ticker Loop (RAF + 1000ms fallback + visibilitychange snap)
  let rafId = null;
  let fallbackInterval = null;

  function tickRAF() {
    if (timerState.status === 'idle' && timerState.mode !== 'clock') {
      rafId = null;
      return;
    }
    if (document.visibilityState === 'visible') {
      renderFrame({ animateFlip: true });
    }
    rafId = requestAnimationFrame(tickRAF);
  }

  function startTickLoop() {
    if (rafId === null && (timerState.status !== 'idle' || timerState.mode === 'clock')) {
      rafId = requestAnimationFrame(tickRAF);
    }
    if (fallbackInterval === null) {
      fallbackInterval = setInterval(() => {
        if (timerState.status !== 'idle' || timerState.mode === 'clock') {
          renderFrame({ animateFlip: document.visibilityState === 'visible' });
        }
      }, 1000);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      renderFrame({ animateFlip: false });
    }
  });
  window.addEventListener('focus', () => renderFrame({ animateFlip: false }));

  // Load IndexedDB data
  await openDB();
  sessions = await getAllSessions();
  backgrounds = await getAllBackgrounds();
  if (prefs.useCustomBg && !backgrounds.some((b) => b.id === prefs.activeBgId)) {
    prefs = { ...prefs, useCustomBg: false, activeBgId: backgrounds[0]?.id || null };
    persistPrefs();
  }

  // Initial Hydration
  i18n.applyToDOM();
  langToggleLabel.textContent = i18n.getLang().toUpperCase();
  applyVisualPrefs();
  tagManager.syncActivePill();
  audioPopover.syncQuickControls();
  syncFullscreenButton();
  await wakeLock.setEnabled(prefs.wakeLockEnabled, isClockOrTimerRunning());
  runHabitRollover({ silent: true });
  rpgPanel.render();
  renderDailyGoal(null, true);
  syncPresetsBarIfNeeded(true);
  renderFrame({ animateFlip: false });
  if (timerState.status !== 'idle' || timerState.mode === 'clock') {
    startTickLoop();
    zenMode.sync();
  }

  // Register Service Worker for offline airplane-mode usage
  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./sw.js', { scope: './' });
    } catch {
      // Ignore SW registration failure in restricted environments
    }
  }
}

bootstrap();
