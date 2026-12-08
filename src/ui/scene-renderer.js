import { RPG_BOSSES } from '../core/gamification.js';
import {
  renderBotanySceneSvg,
  renderPlantMiniSvg,
  renderExpeditionSceneSvg,
  renderCompanionSceneSvg,
  renderRpgBossSceneSvg,
} from './scene-art.js';
import { createSceneParticles } from './scene-particles.js';

export { renderPlantMiniSvg };

export function createSceneRenderer({
  t,
  getPrefs,
  getGamification,
  onSelectScene,
  onCycleOption,
  onToggleSize,
}) {
  const cardEl = document.getElementById('gamified-scene-card');
  const tabsEl = document.getElementById('scene-theme-tabs');
  const optionBtn = document.getElementById('btn-scene-option');
  const sizeBtn = document.getElementById('btn-scene-size');
  const svgEl = document.getElementById('scene-svg');
  const canvasEl = document.getElementById('scene-particles-canvas');
  const captionLeft = document.getElementById('scene-caption-left');
  const captionRight = document.getElementById('scene-caption-right');

  const particles = createSceneParticles(canvasEl);

  let lastCompanionMood = '';
  let lastSvgMarkup = '';
  let lastCaptionLeft = '';
  let lastCaptionRight = '';
  let lastRpgMinute = 0;
  let strikeTimer = null;

  let currentPlaybackRate = 0.55;
  let targetPlaybackRate = 0.55;
  let rateRaf = null;

  function applyPlaybackRateToSvg(rate) {
    if (!svgEl || typeof svgEl.getAnimations !== 'function') return;
    try {
      const anims = svgEl.getAnimations({ subtree: true });
      for (const anim of anims) {
        if (typeof anim.updatePlaybackRate === 'function') {
          anim.updatePlaybackRate(rate);
        } else {
          anim.playbackRate = rate;
        }
      }
    } catch {
      // Ignore WAAPI unsupported edge cases
    }
  }

  function glidePlaybackRate(nextTarget) {
    if (Math.abs(nextTarget - targetPlaybackRate) < 0.01) return;
    targetPlaybackRate = nextTarget;
    if (rateRaf !== null) return;

    const stepRate = () => {
      const diff = targetPlaybackRate - currentPlaybackRate;
      if (Math.abs(diff) < 0.02) {
        currentPlaybackRate = targetPlaybackRate;
        applyPlaybackRateToSvg(currentPlaybackRate);
        rateRaf = null;
        return;
      }
      currentPlaybackRate += diff * 0.1;
      applyPlaybackRateToSvg(currentPlaybackRate);
      rateRaf = requestAnimationFrame(stepRate);
    };
    rateRaf = requestAnimationFrame(stepRate);
  }

  function setSvgIfChanged(markup) {
    if (markup !== lastSvgMarkup) {
      lastSvgMarkup = markup;
      svgEl.innerHTML = markup;
      applyPlaybackRateToSvg(currentPlaybackRate);
    }
  }

  function setCaptionsIfChanged(leftText, rightHtml) {
    if (leftText !== lastCaptionLeft) {
      lastCaptionLeft = leftText;
      captionLeft.textContent = leftText;
    }
    if (rightHtml !== lastCaptionRight) {
      lastCaptionRight = rightHtml;
      captionRight.innerHTML = rightHtml;
    }
  }

  function triggerStrikeFlash() {
    cardEl.classList.remove('is-strike-flash');
    void cardEl.offsetWidth;
    cardEl.classList.add('is-strike-flash');
    particles.burstEmbers();
    if (strikeTimer) clearTimeout(strikeTimer);
    strikeTimer = setTimeout(() => {
      cardEl.classList.remove('is-strike-flash');
      strikeTimer = null;
    }, 760);
  }

  tabsEl.querySelectorAll('[data-scene]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectScene(btn.getAttribute('data-scene'));
    });
  });

  optionBtn.addEventListener('click', onCycleOption);
  if (sizeBtn && onToggleSize) {
    sizeBtn.addEventListener('click', onToggleSize);
  }

  function getPlantStage(state, progress) {
    if (state.status === 'idle') return 1;
    if (state.mode === 'flowtime') {
      const p = progress >= 0 ? progress : 0;
      if (p < 0.2) return 1;
      if (p < 0.45) return 2;
      if (p < 0.7) return 3;
      if (p < 0.95) return 4;
      return 5;
    }
    if (progress < 0.15) return 1;
    if (progress < 0.38) return 2;
    if (progress < 0.68) return 3;
    if (progress < 0.96) return 4;
    return 5;
  }

  function syncSizeButton(prefs) {
    if (!sizeBtn) return;
    const isWide = prefs.gamifiedSceneSize !== 'compact';
    sizeBtn.setAttribute('aria-pressed', String(isWide));
    sizeBtn.setAttribute('aria-label', t('scene.sizeToggleAria'));
    sizeBtn.setAttribute('title', t('scene.sizeToggleAria'));
    sizeBtn.innerHTML = `
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        ${isWide ? '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/>' : '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>'}
      </svg>
      <span>${isWide ? t('scene.sizeWide') : t('scene.sizeCompact')}</span>
    `;
  }

  function render(state, snapshot) {
    const prefs = getPrefs();
    if (!prefs.gamifiedSceneEnabled) {
      cardEl.hidden = true;
      particles.configure({ scene: 'botany', variant: 'bonsai', motion: 'idle', visible: false });
      return;
    }
    cardEl.hidden = false;

    const g = getGamification();
    const activeScene = g.activeScene;
    const isRunning = state.status === 'running';
    const isBreak = state.status === 'break';
    const motion = isRunning ? 'running' : isBreak ? 'break' : 'idle';

    cardEl.setAttribute('data-active-scene', activeScene);
    cardEl.setAttribute('data-scene-motion', motion);
    cardEl.classList.toggle('is-animating', isRunning);
    glidePlaybackRate(isRunning ? 1.0 : isBreak ? 0.25 : 0.55);
    syncSizeButton(prefs);

    tabsEl.querySelectorAll('[data-scene]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-scene') === activeScene);
    });

    const progress = state.mode === 'flowtime'
      ? Math.min(1, (snapshot.liveFocusMs || 0) / (25 * 60_000))
      : Math.max(0, Math.min(1, snapshot.progress || 0));

    let variant = g.selectedSpecies;

    if (activeScene === 'botany') {
      lastRpgMinute = 0;
      const stage = getPlantStage(state, progress);
      variant = g.selectedSpecies;
      optionBtn.hidden = false;
      optionBtn.textContent = t(`species.${g.selectedSpecies}`);
      setSvgIfChanged(renderBotanySceneSvg(g.selectedSpecies, stage));
      const rightHtml = isBreak
        ? `<span class="scene-status-pill">${t('scene.breakSafe')}</span>`
        : `<span>${Math.round(progress * 100)}%</span>`;
      setCaptionsIfChanged(`${t(`species.${g.selectedSpecies}`)} · ${t(`scene.stage.${stage}`)}`, rightHtml);
    } else if (activeScene === 'expedition') {
      lastRpgMinute = 0;
      const steppedProgress = Math.round(progress * 50) / 50;
      variant = g.selectedBiome;
      optionBtn.hidden = false;
      optionBtn.textContent = t(`biome.${g.selectedBiome}`);
      setSvgIfChanged(renderExpeditionSceneSvg(g.selectedBiome, steppedProgress));
      setCaptionsIfChanged(t(`biome.${g.selectedBiome}`), `<span>${Math.round(progress * 100)}%</span>`);
    } else if (activeScene === 'companion') {
      lastRpgMinute = 0;
      variant = g.selectedCreature;
      optionBtn.hidden = false;
      optionBtn.textContent = `${t(`creature.${g.selectedCreature}`)} · ${t(`activity.${g.companionActivity}`)}`;
      setSvgIfChanged(renderCompanionSceneSvg(g.selectedCreature, g.companionActivity, g.equippedAccessories));
      const moodKey = isBreak
        ? 'companion.break'
        : isRunning
          ? 'companion.running'
          : lastCompanionMood || 'companion.idle';
      setCaptionsIfChanged(t(moodKey), '');
    } else {
      const boss = RPG_BOSSES[g.activeBossIndex % RPG_BOSSES.length];
      variant = boss.id;
      optionBtn.hidden = true;
      const hpPct = state.status === 'idle' ? 100 : Math.max(0, Math.round((1 - progress) * 100));
      setSvgIfChanged(renderRpgBossSceneSvg(boss.id, hpPct, false));
      const rightHtml = `
        <div class="boss-hp-group">
          <span>${t('boss.hp', { pct: hpPct })}</span>
          <div class="boss-hp-track"><div class="boss-hp-fill" style="width:${hpPct}%;"></div></div>
        </div>
      `;
      setCaptionsIfChanged(t(`boss.${boss.id}`), rightHtml);

      if (isRunning) {
        const currentMin = Math.floor((snapshot.liveFocusMs || 0) / 60_000);
        if (currentMin > lastRpgMinute) {
          lastRpgMinute = currentMin;
          triggerStrikeFlash();
        }
      } else if (state.status === 'idle') {
        lastRpgMinute = 0;
      }
    }

    particles.configure({
      scene: activeScene,
      variant,
      motion,
      visible: true,
    });
  }

  function flashCompleted() {
    lastCompanionMood = 'companion.completed';
    if (getPrefs().gamifiedSceneEnabled) {
      triggerStrikeFlash();
    }
    setTimeout(() => {
      lastCompanionMood = '';
    }, 6000);
  }

  return { render, flashCompleted };
}
