import { VALID_THEMES } from '../core/storage.js';

export const THEME_META = {
  bento: {
    bg: 'linear-gradient(155deg, #1b2220 0%, #141517 65%, #302019 100%)',
    text: '#f4f2ed',
    accent: '#e86f3a',
    metaColor: '#131517',
  },
  amoled: {
    bg: '#000000',
    text: '#f5f5f5',
    accent: '#f59e0b',
    metaColor: '#000000',
  },
  sunset: {
    bg: 'linear-gradient(145deg, #4b182e 0%, #992d34 55%, #d65b31 100%)',
    text: '#ffffff',
    accent: '#ffb454',
    metaColor: '#3a1426',
  },
  cyber: {
    bg: 'linear-gradient(155deg, #060913 0%, #0b1830 70%, #190d22 100%)',
    text: '#eefaff',
    accent: '#00e5ff',
    metaColor: '#060a14',
  },
  matcha: {
    bg: 'linear-gradient(155deg, #eef3ea 0%, #dce7d5 100%)',
    text: '#1b281f',
    accent: '#4c7448',
    metaColor: '#e7efe1',
  },
  nordic: {
    bg: 'linear-gradient(155deg, #f8fafc 0%, #e7edf5 100%)',
    text: '#0f172a',
    accent: '#2563eb',
    metaColor: '#f2f5f9',
  },
  lofi: {
    bg: 'linear-gradient(155deg, #1b1427 0%, #342142 55%, #683b44 100%)',
    text: '#faf3eb',
    accent: '#f0a46a',
    metaColor: '#1f172b',
  },
  ocean: {
    bg: 'linear-gradient(155deg, #04131d 0%, #082638 55%, #0c394d 100%)',
    text: '#edf7fb',
    accent: '#38bdf8',
    metaColor: '#051621',
  },
};

export function createThemeStudio({
  t,
  getPrefs,
  getGamification,
  getBackgrounds,
  onSelectTheme,
  onSelectClockStyle,
  onUploadBgFile,
  onSelectCustomBg,
  onDisableCustomBg,
  onDeleteCustomBg,
  onUpdateBlurDim,
  onUpdateBehavior,
  onUpdateGamification,
  onModalToggle,
}) {
  const openBtn = document.getElementById('btn-theme-studio');
  const backdrop = document.getElementById('modal-theme-studio');
  const closeBtn = document.getElementById('btn-close-studio');
  const bodyEl = document.getElementById('theme-studio-body');
  const fileInput = document.getElementById('input-bg-upload');

  const thumbUrls = new Map();

  function revokeThumbUrls() {
    for (const url of thumbUrls.values()) {
      URL.revokeObjectURL(url);
    }
    thumbUrls.clear();
  }

  function render() {
    const prefs = getPrefs();
    const backgrounds = getBackgrounds();

    revokeThumbUrls();

    const clockCardsHtml = [
      { id: 'flip', key: 'studio.clockFlip', icon: '12|00' },
      { id: 'minimal', key: 'studio.clockMinimal', icon: '25:00' },
      { id: 'ring', key: 'studio.clockRing', icon: '◯' },
    ]
      .map(
        (c) => `
      <button type="button" class="choice-card ${prefs.clockStyle === c.id ? 'is-selected' : ''}" id="btn-clock-style-${c.id}" data-clock-style="${c.id}">
        <span style="font-family:var(--font-display);font-size:1.15rem;font-weight:700;">${c.icon}</span>
        <span>${t(c.key)}</span>
      </button>
    `
      )
      .join('');

    const themeCardsHtml = VALID_THEMES.map((id) => {
      const meta = THEME_META[id];
      const selected = !prefs.useCustomBg && prefs.theme === id;
      return `
        <button type="button" class="theme-card ${selected ? 'is-selected' : ''}" id="btn-theme-${id}" data-theme-id="${id}">
          <div class="theme-swatch" style="background:${meta.bg};color:${meta.text};">
            <span>25:00</span>
            <span class="theme-swatch-dot" style="background:${meta.accent};"></span>
          </div>
          <span class="theme-card-name">${t(`theme.${id}`)}</span>
        </button>
      `;
    }).join('');

    let thumbsHtml = '';
    if (backgrounds.length === 0) {
      thumbsHtml = `<p class="modal-subtitle" style="margin:6px 0 0;">${t('studio.noSavedPhotos')}</p>`;
    } else {
      thumbsHtml = `<div class="photo-strip">${backgrounds
        .map((bg) => {
          const url = URL.createObjectURL(bg.blob);
          thumbUrls.set(bg.id, url);
          const isSel = prefs.useCustomBg && prefs.activeBgId === bg.id;
          return `
            <div class="photo-thumb-card ${isSel ? 'is-selected' : ''}">
              <button type="button" class="photo-thumb-select" data-bg-select="${bg.id}" aria-label="${bg.name || 'Wallpaper'}">
                <img src="${url}" alt="${bg.name || 'Custom background'}">
              </button>
              <button type="button" class="photo-thumb-del" data-bg-del="${bg.id}" aria-label="${t('studio.removePhoto')}" title="${t('studio.removePhoto')}">✕</button>
            </div>
          `;
        })
        .join('')}</div>`;
    }

    bodyEl.innerHTML = `
      <section>
        <h3 class="section-label">${t('studio.clockStyle')}</h3>
        <div class="clock-style-grid">${clockCardsHtml}</div>
      </section>

      <section>
        <h3 class="section-label">${t('studio.themesTitle')}</h3>
        <div class="theme-gallery-grid">${themeCardsHtml}</div>
      </section>

      <section>
        <h3 class="section-label">${t('studio.customBgTitle')}</h3>
        <div class="bg-upload-actions">
          <button type="button" class="btn-primary" id="btn-studio-upload-bg" style="height:38px;padding:0 16px;font-size:0.86rem;">
            ${t('studio.uploadBtn')}
          </button>
          <button type="button" class="pill-btn ${!prefs.useCustomBg ? 'is-active' : ''}" id="btn-studio-use-theme" ${prefs.useCustomBg ? '' : 'hidden'}>
            ${t('studio.useThemeBg')}
          </button>
        </div>

        <div class="field-grid" style="margin-top:8px;">
          <div class="range-row">
            <div class="range-row-head">
              <label for="slider-bg-blur">${t('studio.blurLabel')}</label>
              <span id="val-bg-blur">${prefs.bgBlur}px</span>
            </div>
            <input type="range" class="kairo-range" id="slider-bg-blur" min="0" max="24" value="${prefs.bgBlur}">
          </div>
          <div class="range-row">
            <div class="range-row-head">
              <label for="slider-bg-dim">${t('studio.dimmerLabel')}</label>
              <span id="val-bg-dim">${prefs.bgDim}%</span>
            </div>
            <input type="range" class="kairo-range" id="slider-bg-dim" min="0" max="85" value="${prefs.bgDim}">
          </div>
        </div>

        <div style="margin-top:14px;">
          <div style="font-size:0.8rem;font-weight:600;color:var(--text-secondary);">${t('studio.savedPhotos')}</div>
          ${thumbsHtml}
        </div>
      </section>

      <section>
        <h3 class="section-label">${t('studio.displayTitle')}</h3>
        <div class="toggle-line">
          <span>${t('studio.hideSecondsLabel')}</span>
          <button type="button" role="switch" class="switch-btn" id="switch-hide-seconds" aria-checked="${String(prefs.hideSeconds)}"></button>
        </div>
        <div class="toggle-line">
          <div>
            <div>${t('studio.oledShiftLabel')}</div>
            <div class="popover-sub">${t('studio.oledShiftHint')}</div>
          </div>
          <button type="button" role="switch" class="switch-btn" id="switch-oled-shift" aria-checked="${String(prefs.oledShiftEnabled)}"></button>
        </div>
        <div class="toggle-line">
          <span>${t('studio.clockFormatLabel')}</span>
          <div class="mode-tabs" style="padding:3px;">
            <button type="button" class="mode-tab ${prefs.clockFormat === '24h' ? 'is-active' : ''}" id="btn-clock-fmt-24h" style="height:28px;padding:0 11px;font-size:0.78rem;">24h</button>
            <button type="button" class="mode-tab ${prefs.clockFormat === '12h' ? 'is-active' : ''}" id="btn-clock-fmt-12h" style="height:28px;padding:0 11px;font-size:0.78rem;">12h</button>
          </div>
        </div>
      </section>

      <section>
        <h3 class="section-label">${t('studio.behaviorTitle')}</h3>
        <div class="toggle-line">
          <span>${t('audio.flipSoundLabel')}</span>
          <button type="button" role="switch" class="switch-btn" id="switch-studio-flip-sound" aria-checked="${String(prefs.flipSoundEnabled)}"></button>
        </div>
        <div class="toggle-line">
          <span>${t('studio.zenModeLabel')}</span>
          <button type="button" role="switch" class="switch-btn" id="switch-zen-mode" aria-checked="${String(prefs.zenModeEnabled)}"></button>
        </div>
        <div class="field-grid" style="margin-top:8px;">
          <div class="field">
            <label for="input-ritual-seconds">${t('studio.ritualDurationLabel')}</label>
            <input type="number" class="input-box" id="input-ritual-seconds" min="3" max="60" value="${prefs.ritualDurationSec}">
          </div>
          <div class="field">
            <label for="input-ritual-phrase">${t('studio.ritualPhraseLabel')}</label>
            <input type="text" class="input-box" id="input-ritual-phrase" maxlength="140" placeholder="${t('studio.ritualPhrasePlaceholder')}">
          </div>
        </div>
      </section>

      <section>
        <h3 class="section-label">${t('studio.gamificationTitle')}</h3>
        <div class="toggle-line">
          <div>
            <div>${t('studio.gamifiedSceneLabel')}</div>
            <div class="popover-sub">${t('studio.gamifiedSceneHint')}</div>
          </div>
          <button type="button" role="switch" class="switch-btn" id="switch-gamified-scene" aria-checked="${String(prefs.gamifiedSceneEnabled)}"></button>
        </div>
        <div class="toggle-line" id="row-scene-size" ${prefs.gamifiedSceneEnabled ? '' : 'hidden'}>
          <span>${t('studio.sceneSizeLabel')}</span>
          <div class="mode-tabs" style="padding:3px;">
            <button type="button" class="mode-tab ${prefs.gamifiedSceneSize !== 'compact' ? 'is-active' : ''}" id="btn-scene-size-wide" style="height:28px;padding:0 10px;font-size:0.74rem;">${t('scene.sizeWide')}</button>
            <button type="button" class="mode-tab ${prefs.gamifiedSceneSize === 'compact' ? 'is-active' : ''}" id="btn-scene-size-compact" style="height:28px;padding:0 10px;font-size:0.74rem;">${t('scene.sizeCompact')}</button>
          </div>
        </div>
        <div class="toggle-line">
          <div>
            <div>${t('studio.rpgSystemLabel')}</div>
            <div class="popover-sub">${t('studio.rpgSystemHint')}</div>
          </div>
          <button type="button" role="switch" class="switch-btn" id="switch-rpg-system" aria-checked="${String(prefs.rpgSystemEnabled)}"></button>
        </div>
        <div class="toggle-line" id="row-rpg-philosophy" ${prefs.rpgSystemEnabled ? '' : 'hidden'}>
          <span>${t('studio.philosophyLabel')}</span>
          <div class="mode-tabs" style="padding:3px;">
            <button type="button" class="mode-tab ${(getGamification?.()?.philosophy || 'compassionate') === 'compassionate' ? 'is-active' : ''}" id="btn-philosophy-compassionate" style="height:28px;padding:0 10px;font-size:0.74rem;">${t('studio.philosophyCompassionate')}</button>
            <button type="button" class="mode-tab ${(getGamification?.()?.philosophy || 'compassionate') === 'challenge' ? 'is-active' : ''}" id="btn-philosophy-challenge" style="height:28px;padding:0 10px;font-size:0.74rem;">${t('studio.philosophyChallenge')}</button>
          </div>
        </div>
        <div class="toggle-line">
          <span>${t('studio.dailyGoalLabel')}</span>
          <button type="button" role="switch" class="switch-btn" id="switch-daily-goal" aria-checked="${String(prefs.dailyGoalEnabled)}"></button>
        </div>
        <div class="field-grid" style="margin-top:4px;align-items:end;" ${prefs.dailyGoalEnabled ? '' : 'hidden'}>
          <div class="field">
            <label for="input-daily-goal-min">${t('studio.dailyGoalMinLabel')}</label>
            <input type="number" class="input-box" id="input-daily-goal-min" min="15" max="720" value="${prefs.dailyGoalMin}">
          </div>
          <div class="preset-row" style="margin:0;">
            <button type="button" class="preset-chip" data-goal-min="60">1h</button>
            <button type="button" class="preset-chip" data-goal-min="120">2h</button>
            <button type="button" class="preset-chip" data-goal-min="240">4h</button>
          </div>
        </div>
      </section>

      <section>
        <h3 class="section-label">${t('studio.shortcutsTitle')}</h3>
        <div class="shortcuts-strip">
          <span class="shortcut-chip"><kbd class="shortcut-kbd">Space</kbd><span>${t('shortcut.space')}</span></span>
          <span class="shortcut-chip"><kbd class="shortcut-kbd">R</kbd><span>${t('shortcut.r')}</span></span>
          <span class="shortcut-chip"><kbd class="shortcut-kbd">N</kbd><span>${t('shortcut.n')}</span></span>
          <span class="shortcut-chip"><kbd class="shortcut-kbd">F</kbd><span>${t('shortcut.f')}</span></span>
          <span class="shortcut-chip"><kbd class="shortcut-kbd">M</kbd><span>${t('shortcut.m')}</span></span>
        </div>
      </section>
    `;

    const phraseInput = document.getElementById('input-ritual-phrase');
    phraseInput.value = prefs.ritualPhrase || '';

    bodyEl.querySelectorAll('[data-clock-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectClockStyle(btn.getAttribute('data-clock-style'));
        render();
      });
    });

    bodyEl.querySelectorAll('[data-theme-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectTheme(btn.getAttribute('data-theme-id'));
        render();
      });
    });

    document.getElementById('btn-studio-upload-bg').addEventListener('click', () => {
      fileInput.click();
    });

    const useThemeBtn = document.getElementById('btn-studio-use-theme');
    if (useThemeBtn) {
      useThemeBtn.addEventListener('click', () => {
        onDisableCustomBg();
        render();
      });
    }

    bodyEl.querySelectorAll('[data-bg-select]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await onSelectCustomBg(btn.getAttribute('data-bg-select'));
        render();
      });
    });

    bodyEl.querySelectorAll('[data-bg-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await onDeleteCustomBg(btn.getAttribute('data-bg-del'));
        render();
      });
    });

    const blurSlider = document.getElementById('slider-bg-blur');
    const dimSlider = document.getElementById('slider-bg-dim');
    const blurVal = document.getElementById('val-bg-blur');
    const dimVal = document.getElementById('val-bg-dim');

    blurSlider.addEventListener('input', () => {
      blurVal.textContent = `${blurSlider.value}px`;
      onUpdateBlurDim({ bgBlur: Number(blurSlider.value) });
    });

    dimSlider.addEventListener('input', () => {
      dimVal.textContent = `${dimSlider.value}%`;
      onUpdateBlurDim({ bgDim: Number(dimSlider.value) });
    });

    const hideSecSwitch = document.getElementById('switch-hide-seconds');
    hideSecSwitch.addEventListener('click', () => {
      const next = hideSecSwitch.getAttribute('aria-checked') !== 'true';
      hideSecSwitch.setAttribute('aria-checked', String(next));
      onUpdateBehavior({ hideSeconds: next });
    });

    const oledSwitch = document.getElementById('switch-oled-shift');
    oledSwitch.addEventListener('click', () => {
      const next = oledSwitch.getAttribute('aria-checked') !== 'true';
      oledSwitch.setAttribute('aria-checked', String(next));
      onUpdateBehavior({ oledShiftEnabled: next });
    });

    document.getElementById('btn-clock-fmt-24h').addEventListener('click', () => {
      onUpdateBehavior({ clockFormat: '24h' });
      render();
    });
    document.getElementById('btn-clock-fmt-12h').addEventListener('click', () => {
      onUpdateBehavior({ clockFormat: '12h' });
      render();
    });

    const studioFlipSwitch = document.getElementById('switch-studio-flip-sound');
    studioFlipSwitch.addEventListener('click', () => {
      const next = studioFlipSwitch.getAttribute('aria-checked') !== 'true';
      studioFlipSwitch.setAttribute('aria-checked', String(next));
      onUpdateBehavior({ flipSoundEnabled: next });
    });

    const zenSwitch = document.getElementById('switch-zen-mode');
    zenSwitch.addEventListener('click', () => {
      const next = zenSwitch.getAttribute('aria-checked') !== 'true';
      zenSwitch.setAttribute('aria-checked', String(next));
      onUpdateBehavior({ zenModeEnabled: next });
    });

    const ritualSecInput = document.getElementById('input-ritual-seconds');
    ritualSecInput.addEventListener('change', () => {
      onUpdateBehavior({ ritualDurationSec: ritualSecInput.value });
      ritualSecInput.value = String(getPrefs().ritualDurationSec);
    });

    phraseInput.addEventListener('input', () => {
      onUpdateBehavior({ ritualPhrase: phraseInput.value });
    });

    const sceneSwitch = document.getElementById('switch-gamified-scene');
    sceneSwitch.addEventListener('click', () => {
      const next = sceneSwitch.getAttribute('aria-checked') !== 'true';
      onUpdateBehavior({ gamifiedSceneEnabled: next });
      render();
    });

    const sizeWideBtn = document.getElementById('btn-scene-size-wide');
    const sizeCompactBtn = document.getElementById('btn-scene-size-compact');
    if (sizeWideBtn && sizeCompactBtn) {
      sizeWideBtn.addEventListener('click', () => {
        onUpdateBehavior({ gamifiedSceneSize: 'wide' });
        render();
      });
      sizeCompactBtn.addEventListener('click', () => {
        onUpdateBehavior({ gamifiedSceneSize: 'compact' });
        render();
      });
    }

    const rpgSwitch = document.getElementById('switch-rpg-system');
    rpgSwitch.addEventListener('click', () => {
      const next = rpgSwitch.getAttribute('aria-checked') !== 'true';
      onUpdateBehavior({ rpgSystemEnabled: next });
      render();
    });

    const compBtn = document.getElementById('btn-philosophy-compassionate');
    const chalBtn = document.getElementById('btn-philosophy-challenge');
    if (compBtn && chalBtn) {
      compBtn.addEventListener('click', () => {
        if (onUpdateGamification) onUpdateGamification({ philosophy: 'compassionate', hp: 100 });
        render();
      });
      chalBtn.addEventListener('click', () => {
        if (onUpdateGamification) onUpdateGamification({ philosophy: 'challenge' });
        render();
      });
    }

    const dailySwitch = document.getElementById('switch-daily-goal');
    dailySwitch.addEventListener('click', () => {
      const next = dailySwitch.getAttribute('aria-checked') !== 'true';
      onUpdateBehavior({ dailyGoalEnabled: next });
      render();
    });

    const dailyGoalInput = document.getElementById('input-daily-goal-min');
    if (dailyGoalInput) {
      dailyGoalInput.addEventListener('change', () => {
        const clamped = Math.max(15, Math.min(720, Math.round(Number(dailyGoalInput.value) || 120)));
        onUpdateBehavior({ dailyGoalMin: clamped });
        dailyGoalInput.value = String(clamped);
      });
    }

    bodyEl.querySelectorAll('[data-goal-min]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onUpdateBehavior({ dailyGoalMin: Number(btn.getAttribute('data-goal-min')) });
        render();
      });
    });
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    await onUploadBgFile(file);
    if (!backdrop.hidden) render();
  });

  function open() {
    render();
    backdrop.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    if (onModalToggle) onModalToggle(true);
  }

  function close() {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    revokeThumbUrls();
    if (onModalToggle) onModalToggle(false);
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  return {
    open,
    close,
    isOpen: () => !backdrop.hidden,
    refreshIfOpen: () => {
      if (!backdrop.hidden) render();
    },
  };
}
