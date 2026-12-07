import { formatDurationCompact } from '../core/stats.js';

export function createControlsController({
  t,
  getState,
  getPrefs,
  onSelectMode,
  onSelectPomodoroPhase,
  onUpdateConfig,
  onStart,
  onTakeBreak,
  onResume,
  onFinish,
  onDiscard,
  onSkipPomodoroPhase,
  onToggleRitual,
  onToggleClockFormat,
  onToggleHideSeconds,
  onToggleOledShift,
  onPopoverToggle,
}) {
  const modeTabsEl = document.getElementById('mode-tabs');
  const modeButtons = Array.from(modeTabsEl.querySelectorAll('.mode-tab'));

  const actionRowEl = document.getElementById('action-row');
  const startBtn = document.getElementById('btn-start-session');
  const takeBreakBtn = document.getElementById('btn-take-break');
  const resumeBtn = document.getElementById('btn-resume-session');
  const finishBtn = document.getElementById('btn-finish-session');
  const discardBtn = document.getElementById('btn-discard-session');

  const secondaryTogglesEl = document.getElementById('secondary-toggles');
  const configBtn = document.getElementById('btn-timer-config');
  const ritualBtn = document.getElementById('btn-ritual-toggle');
  const ritualLabel = document.getElementById('ritual-toggle-label');
  const skipPhaseBtn = document.getElementById('btn-skip-pomodoro-phase');

  const standbyFormatBtn = document.getElementById('btn-standby-format');
  const standbySecondsBtn = document.getElementById('btn-standby-seconds');
  const standbyOledBtn = document.getElementById('btn-standby-oled');

  const phaseLabelEl = document.getElementById('phase-label');
  const tagSelectorBtn = document.getElementById('btn-tag-selector');
  const cycleDotsEl = document.getElementById('pomodoro-cycle-dots');
  const liveStripEl = document.getElementById('session-live-strip');
  const liveFocusPill = document.getElementById('live-focus-pill');
  const liveBreakPill = document.getElementById('live-break-pill');

  const configPopover = document.getElementById('popover-timer-config');
  const configTitle = document.getElementById('config-popover-title');
  const configBody = document.getElementById('config-popover-body');
  const closeConfigBtn = document.getElementById('btn-close-timer-config');

  function positionPopover() {
    const rect = configBtn.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2));
    configPopover.style.left = `${left}px`;
    const spaceAbove = rect.top;
    if (spaceAbove > 280) {
      configPopover.style.bottom = `${window.innerHeight - rect.top + 10}px`;
      configPopover.style.top = 'auto';
    } else {
      configPopover.style.top = `${rect.bottom + 10}px`;
      configPopover.style.bottom = 'auto';
    }
  }

  function renderConfigPopover() {
    const state = getState();
    const cfg = state.config;

    if (state.mode === 'pomodoro') {
      configTitle.textContent = t('settings.pomodoroTitle');
      configBody.innerHTML = `
        <div class="field-grid">
          <div class="field">
            <label for="cfg-pomo-focus">${t('settings.focusMin')}</label>
            <input type="number" class="input-box" id="cfg-pomo-focus" min="1" max="180" value="${cfg.pomodoroFocusMin}">
          </div>
          <div class="field">
            <label for="cfg-pomo-short">${t('settings.shortBreakMin')}</label>
            <input type="number" class="input-box" id="cfg-pomo-short" min="1" max="60" value="${cfg.pomodoroShortBreakMin}">
          </div>
          <div class="field">
            <label for="cfg-pomo-long">${t('settings.longBreakMin')}</label>
            <input type="number" class="input-box" id="cfg-pomo-long" min="1" max="90" value="${cfg.pomodoroLongBreakMin}">
          </div>
          <div class="field">
            <label for="cfg-pomo-cycles">${t('settings.cycles')}</label>
            <input type="number" class="input-box" id="cfg-pomo-cycles" min="1" max="12" value="${cfg.pomodoroCyclesBeforeLong}">
          </div>
        </div>
        <div class="preset-row" style="margin-top:12px;">
          <button type="button" class="preset-chip" data-pomo-preset="25-5-15">25 / 5 / 15</button>
          <button type="button" class="preset-chip" data-pomo-preset="50-10-20">50 / 10 / 20</button>
          <button type="button" class="preset-chip" data-pomo-preset="90-15-30">90 / 15 / 30</button>
        </div>
        <div class="preset-row">
          <button type="button" class="preset-chip ${state.pomodoroPhase === 'focus' ? 'is-selected' : ''}" data-pomo-phase="focus">${t('phase.focus')}</button>
          <button type="button" class="preset-chip ${state.pomodoroPhase === 'shortBreak' ? 'is-selected' : ''}" data-pomo-phase="shortBreak">${t('phase.shortBreak')}</button>
          <button type="button" class="preset-chip ${state.pomodoroPhase === 'longBreak' ? 'is-selected' : ''}" data-pomo-phase="longBreak">${t('phase.longBreak')}</button>
        </div>
      `;

      const commitPomodoro = () => {
        onUpdateConfig({
          pomodoroFocusMin: document.getElementById('cfg-pomo-focus').value,
          pomodoroShortBreakMin: document.getElementById('cfg-pomo-short').value,
          pomodoroLongBreakMin: document.getElementById('cfg-pomo-long').value,
          pomodoroCyclesBeforeLong: document.getElementById('cfg-pomo-cycles').value,
        });
      };

      ['cfg-pomo-focus', 'cfg-pomo-short', 'cfg-pomo-long', 'cfg-pomo-cycles'].forEach((id) => {
        const input = document.getElementById(id);
        input.addEventListener('input', commitPomodoro);
        input.addEventListener('change', commitPomodoro);
      });

      configBody.querySelectorAll('[data-pomo-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [f, s, l] = btn.getAttribute('data-pomo-preset').split('-').map(Number);
          onUpdateConfig({
            pomodoroFocusMin: f,
            pomodoroShortBreakMin: s,
            pomodoroLongBreakMin: l,
          });
          renderConfigPopover();
        });
      });

      configBody.querySelectorAll('[data-pomo-phase]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onSelectPomodoroPhase(btn.getAttribute('data-pomo-phase'));
          renderConfigPopover();
        });
      });
    } else if (state.mode === 'countdown') {
      configTitle.textContent = t('settings.countdownTitle');
      configBody.innerHTML = `
        <div class="field-grid">
          <div class="field">
            <label for="cfg-cd-hours">${t('settings.hours')}</label>
            <input type="number" class="input-box" id="cfg-cd-hours" min="0" max="12" value="${cfg.countdownHours}">
          </div>
          <div class="field">
            <label for="cfg-cd-minutes">${t('settings.minutes')}</label>
            <input type="number" class="input-box" id="cfg-cd-minutes" min="0" max="720" value="${cfg.countdownMinutes}">
          </div>
        </div>
        <div class="preset-row">
          <button type="button" class="preset-chip" data-cd-min="1">1m</button>
          <button type="button" class="preset-chip" data-cd-min="15">15m</button>
          <button type="button" class="preset-chip" data-cd-min="45">45m</button>
          <button type="button" class="preset-chip" data-cd-min="90">1h 30m</button>
          <button type="button" class="preset-chip" data-cd-min="180">3h</button>
          <button type="button" class="preset-chip" data-cd-min="720">12h</button>
        </div>
      `;

      const commitCountdown = () => {
        const hEl = document.getElementById('cfg-cd-hours');
        const mEl = document.getElementById('cfg-cd-minutes');
        onUpdateConfig({
          countdownHours: hEl.value,
          countdownMinutes: mEl.value,
        });
      };

      const hInput = document.getElementById('cfg-cd-hours');
      const mInput = document.getElementById('cfg-cd-minutes');
      [hInput, mInput].forEach((input) => {
        input.addEventListener('input', commitCountdown);
        input.addEventListener('change', () => {
          commitCountdown();
          const updated = getState().config;
          hInput.value = String(updated.countdownHours);
          mInput.value = String(updated.countdownMinutes);
        });
      });

      configBody.querySelectorAll('[data-cd-min]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const total = Number(btn.getAttribute('data-cd-min'));
          onUpdateConfig({
            countdownHours: Math.floor(total / 60),
            countdownMinutes: total % 60,
          });
          renderConfigPopover();
        });
      });
    } else {
      configTitle.textContent = t('mode.flowtime');
      configBody.innerHTML = `
        <p class="popover-sub" style="margin:0;font-size:0.86rem;line-height:1.5;">${t('settings.flowtimeHint')}</p>
      `;
    }
  }

  function openConfigPopover() {
    renderConfigPopover();
    configPopover.hidden = false;
    configBtn.setAttribute('aria-expanded', 'true');
    positionPopover();
    if (onPopoverToggle) onPopoverToggle(true);
  }

  function closeConfigPopover() {
    if (configPopover.hidden) return;
    configPopover.hidden = true;
    configBtn.setAttribute('aria-expanded', 'false');
    if (onPopoverToggle) onPopoverToggle(false);
  }

  function toggleConfigPopover() {
    if (configPopover.hidden) openConfigPopover();
    else closeConfigPopover();
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const state = getState();
      if (state.status !== 'idle') return;
      closeConfigPopover();
      onSelectMode(btn.getAttribute('data-mode'));
    });
  });

  startBtn.addEventListener('click', () => {
    closeConfigPopover();
    onStart();
  });
  takeBreakBtn.addEventListener('click', onTakeBreak);
  resumeBtn.addEventListener('click', onResume);
  finishBtn.addEventListener('click', onFinish);
  discardBtn.addEventListener('click', onDiscard);
  skipPhaseBtn.addEventListener('click', onSkipPomodoroPhase);
  configBtn.addEventListener('click', toggleConfigPopover);
  closeConfigBtn.addEventListener('click', closeConfigPopover);
  ritualBtn.addEventListener('click', onToggleRitual);
  standbyFormatBtn.addEventListener('click', onToggleClockFormat);
  standbySecondsBtn.addEventListener('click', onToggleHideSeconds);
  standbyOledBtn.addEventListener('click', onToggleOledShift);

  document.addEventListener('pointerdown', (e) => {
    if (!configPopover.hidden && !configPopover.contains(e.target) && !configBtn.contains(e.target)) {
      closeConfigPopover();
    }
  });

  function render(snapshot) {
    const state = getState();
    const prefs = getPrefs();
    const isClockMode = state.mode === 'clock';
    const isIdle = state.status === 'idle';
    const isRunning = state.status === 'running';
    const isBreak = state.status === 'break';
    const isPomodoroRest = state.mode === 'pomodoro' && state.pomodoroPhase !== 'focus';

    document.documentElement.setAttribute('data-status', isClockMode ? 'running' : state.status);

    // Mode tabs visible when idle (including Clock standby mode)
    modeTabsEl.hidden = !isIdle;
    modeButtons.forEach((btn) => {
      const m = btn.getAttribute('data-mode');
      const active = m === state.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    // Action buttons visibility
    actionRowEl.hidden = isClockMode;
    startBtn.hidden = !isIdle || isClockMode;
    startBtn.textContent = isPomodoroRest ? t('controls.startBreak') : t('controls.start');
    takeBreakBtn.hidden = !isRunning || isClockMode;
    resumeBtn.hidden = !isBreak || isClockMode;
    finishBtn.hidden = isIdle || isPomodoroRest || isClockMode;
    discardBtn.hidden = isIdle || isClockMode;

    secondaryTogglesEl.hidden = !isIdle && !isPomodoroRest;
    configBtn.hidden = !isIdle || isClockMode;
    ritualBtn.hidden = !isIdle || isPomodoroRest || isClockMode;
    skipPhaseBtn.hidden = !isPomodoroRest || isClockMode;

    // Standby Clock quick pills
    standbyFormatBtn.hidden = !isClockMode;
    standbySecondsBtn.hidden = !isClockMode;
    standbyOledBtn.hidden = !isClockMode;
    if (isClockMode) {
      standbyFormatBtn.textContent = prefs.clockFormat === '12h' ? t('clock.format12h') : t('clock.format24h');
      standbySecondsBtn.textContent = prefs.hideSeconds ? t('clock.showSeconds') : t('clock.hideSeconds');
      standbySecondsBtn.classList.toggle('is-active', prefs.hideSeconds);
      standbyOledBtn.textContent = t('clock.oledShort');
      standbyOledBtn.classList.toggle('is-active', prefs.oledShiftEnabled);
      standbyOledBtn.setAttribute('aria-pressed', String(prefs.oledShiftEnabled));
    }

    ritualBtn.classList.toggle('is-active', prefs.ritualEnabled);
    ritualBtn.setAttribute('aria-pressed', String(prefs.ritualEnabled));
    ritualLabel.textContent = prefs.ritualEnabled ? t('controls.ritualOn') : t('controls.ritualToggle');

    // Tag pill hidden in Standby Clock mode
    tagSelectorBtn.hidden = isClockMode;

    // Phase label
    let phaseText = '';
    if (isClockMode) {
      phaseText = t('phase.standbyClock');
    } else if (isBreak) {
      phaseText = t('phase.breakPaused');
    } else if (state.mode === 'flowtime') {
      phaseText = isIdle ? t('phase.ready') : t('phase.flow');
    } else if (state.mode === 'pomodoro') {
      if (state.pomodoroPhase === 'shortBreak') phaseText = t('phase.shortBreak');
      else if (state.pomodoroPhase === 'longBreak') phaseText = t('phase.longBreak');
      else phaseText = isIdle ? t('phase.ready') : t('phase.focus');
    } else {
      phaseText = isIdle ? t('phase.ready') : t('phase.focus');
    }
    phaseLabelEl.textContent = phaseText;

    // Pomodoro cycle dots
    if (state.mode === 'pomodoro') {
      cycleDotsEl.hidden = false;
      const total = state.config.pomodoroCyclesBeforeLong;
      cycleDotsEl.innerHTML = '';
      for (let i = 1; i <= total; i++) {
        const dot = document.createElement('span');
        dot.className = 'cycle-dot';
        if (i < state.pomodoroCycle) dot.classList.add('is-done');
        else if (i === state.pomodoroCycle) dot.classList.add('is-current');
        cycleDotsEl.appendChild(dot);
      }
      cycleDotsEl.title = t('phase.cycleInfo', { current: state.pomodoroCycle, total });
    } else {
      cycleDotsEl.hidden = true;
    }

    // Live break / accumulated focus strip
    const showStrip = !isClockMode && !isIdle && (isBreak || state.breakCount > 0 || snapshot.liveBreakMs > 0);
    liveStripEl.hidden = !showStrip;
    if (showStrip) {
      liveFocusPill.textContent = t('controls.focusAccumulated', {
        time: formatDurationCompact(snapshot.liveFocusMs),
      });
      liveBreakPill.textContent = t('controls.breakStats', {
        count: state.breakCount,
        time: formatDurationCompact(snapshot.liveBreakMs),
      });
    }

    return phaseText;
  }

  return {
    render,
    closeConfigPopover,
    isPopoverOpen: () => !configPopover.hidden,
    refreshPopoverIfOpen: () => {
      if (!configPopover.hidden) renderConfigPopover();
    },
  };
}
