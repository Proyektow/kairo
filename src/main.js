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
  addSession,
  getAllSessions,
  deleteSession,
  bulkPutSessions,
  clearSessions,
  saveBackground,
  getAllBackgrounds,
  deleteBackground,
  compressImageFile,
} from './core/db.js';
import { createWakeLockManager } from './core/wake-lock.js';
import { createAudioEngine } from './core/audio-engine.js';
import { createOledShiftController } from './core/oled-shift.js';
import { formatDurationCompact } from './core/stats.js';
import { buildBackupPayload, validateAndParseBackup, exportBackupFile } from './core/backup.js';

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

async function bootstrap() {
  let prefs = loadPrefs();
  const i18n = createI18n(prefs.lang);
  const t = i18n.t;

  const savedSession = loadActiveSession();
  let timerState = savedSession
    ? hydrateRestoredState(savedSession, prefs.timerConfig, prefs.activeTagId)
    : createInitialState(prefs.timerConfig, prefs.activeTagId, prefs.mode);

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
  const iconFsEnter = document.getElementById('icon-fs-enter');
  const iconFsExit = document.getElementById('icon-fs-exit');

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

  function applyVisualPrefs() {
    rootEl.setAttribute('data-theme', prefs.theme);
    rootEl.setAttribute('data-clock-style', prefs.clockStyle);
    rootEl.setAttribute('data-hide-seconds', String(Boolean(prefs.hideSeconds)));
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
    const now = Date.now();
    const isClockMode = timerState.mode === 'clock';
    const snapshot = isClockMode
      ? computeClockModeSnapshot(now, { format: prefs.clockFormat, lang: i18n.getLang() })
      : computeSnapshot(timerState, now);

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
        await addSession(result.completedRecord);
        sessions = await getAllSessions();
        statsModal.refreshIfOpen();
        toast.show(
          t('toast.sessionSaved', {
            duration: formatDurationCompact(result.completedRecord.focusMs),
          })
        );
      } else if (result.completionKind === 'pomodoroBreak') {
        toast.show(t('toast.pomodoroBreakDone'));
      }

      renderFrame({ animateFlip: false });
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
    onPanelToggle: () => zenMode.sync(),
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
        await addSession(result.completedRecord);
        sessions = await getAllSessions();
        statsModal.refreshIfOpen();
        toast.show(
          t('toast.sessionSaved', {
            duration: formatDurationCompact(result.completedRecord.focusMs),
          })
        );
      } else {
        toast.show(t('toast.sessionTooShort'));
      }

      renderFrame({ animateFlip: false });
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
      prefs = {
        ...prefs,
        ...partial,
        ritualDurationSec: nextSec,
      };
      persistPrefs();
      applyVisualPrefs();
      audioPopover.refreshIfOpen();
      zenMode.sync();
      renderFrame({ animateFlip: false });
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
    },
    onDeleteTag: (tagId) => {
      const remaining = prefs.tags.filter((tg) => tg.id !== tagId);
      if (remaining.length === 0) return;
      const nextActive = prefs.activeTagId === tagId ? remaining[0].id : prefs.activeTagId;
      prefs = { ...prefs, tags: remaining, activeTagId: nextActive };
      timerState = { ...timerState, tagId: nextActive };
      persistPrefs();
      statsModal.refreshIfOpen();
    },
    onErrorToast: (msg) => toast.show(msg),
    onModalToggle: () => zenMode.sync(),
  });

  statsModal = createStatsModal({
    t,
    getPrefs: () => prefs,
    getSessions: () => sessions,
    onDeleteSession: async (sessionId) => {
      await deleteSession(sessionId);
      sessions = await getAllSessions();
    },
    onExportBackup: () => {
      const { notes, tasks } = sidePanel.getData();
      const payload = buildBackupPayload({ prefs, sessions, notes, tasks });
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
          sidePanel.refreshLang();
          if (timerState.status === 'idle') {
            timerState = createInitialState(prefs.timerConfig, prefs.activeTagId, prefs.mode);
          }
          renderFrame({ animateFlip: false });
        }

        toast.show(t('toast.importSuccess', { added: newCount }));
      } catch {
        toast.show(t('toast.importError'));
      }
    },
    onClearHistory: async () => {
      await clearSessions();
      sessions = [];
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
