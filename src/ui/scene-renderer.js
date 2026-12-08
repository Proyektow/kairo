import {
  PLANT_SPECIES,
  EXPEDITION_BIOMES,
  COMPANION_CREATURES,
  COMPANION_ACTIVITIES,
  RPG_BOSSES,
} from '../core/gamification.js';

function renderPlantInnerMarkup(speciesId, stage = 5) {
  const sp = PLANT_SPECIES.find((s) => s.id === speciesId) || PLANT_SPECIES[0];
  const s = Math.max(1, Math.min(5, stage));

  // Terracotta / ceramic pot
  const pot = `
    <path d="M126 84h48l-6 18h-36z" fill="#b4694e"/>
    <rect x="122" y="79" width="56" height="6" rx="2.5" fill="#c97a5b"/>
    <ellipse cx="150" cy="80" rx="22" ry="2.2" fill="#5c3d2e"/>
  `;

  if (s === 1) {
    return `${pot}<ellipse cx="150" cy="76" rx="5.5" ry="3.8" fill="${sp.color}"/><circle cx="150" cy="74" r="1.5" fill="${sp.accent}"/>`;
  }
  if (s === 2) {
    return `
      ${pot}
      <g class="plant-sway-group">
        <path d="M150 80V63" stroke="#5d8c4d" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="143" cy="63" rx="6" ry="3.2" transform="rotate(-25 143 63)" fill="${sp.color}"/>
        <ellipse cx="157" cy="63" rx="6" ry="3.2" transform="rotate(25 157 63)" fill="${sp.accent}"/>
      </g>
    `;
  }
  if (s === 3) {
    return `
      ${pot}
      <g class="plant-sway-group">
        <path d="M150 80c-1-12 2-24 0-33" stroke="#5a874b" stroke-width="3.5" stroke-linecap="round" fill="none"/>
        <ellipse cx="139" cy="64" rx="8" ry="4" transform="rotate(-28 139 64)" fill="${sp.color}"/>
        <ellipse cx="161" cy="58" rx="8" ry="4" transform="rotate(28 161 58)" fill="${sp.color}"/>
        <circle cx="150" cy="45" r="7" fill="${sp.accent}" opacity="0.9"/>
      </g>
    `;
  }

  // Stage 4 & 5: rich species-distinctive canopy & full bloom
  let canopy = '';
  if (speciesId === 'cactus') {
    canopy = `
      <rect x="141" y="34" width="18" height="47" rx="9" fill="${sp.color}"/>
      <path d="M141 56h-8a5 5 0 0 1-5-5v-9" stroke="${sp.color}" stroke-width="8" stroke-linecap="round" fill="none"/>
      <path d="M159 50h8a5 5 0 0 0 5-5v-7" stroke="${sp.color}" stroke-width="8" stroke-linecap="round" fill="none"/>
      ${s === 5 ? `<circle cx="150" cy="31" r="6" fill="${sp.accent}"/><circle cx="128" cy="39" r="3.5" fill="${sp.accent}"/>` : ''}
    `;
  } else if (speciesId === 'sakura') {
    canopy = `
      <path d="M150 80c-2-16-4-26-14-38M146 58c8-10 14-14 22-18" stroke="#6b4c3b" stroke-width="4" stroke-linecap="round" fill="none"/>
      <circle cx="134" cy="38" r="14" fill="${sp.color}" opacity="0.9"/>
      <circle cx="156" cy="34" r="15" fill="${sp.accent}" opacity="0.92"/>
      <circle cx="168" cy="44" r="11" fill="${sp.color}" opacity="0.88"/>
      ${s === 5 ? `<circle cx="122" cy="54" r="2.2" fill="${sp.accent}"/><circle cx="176" cy="58" r="2" fill="${sp.accent}"/><circle cx="145" cy="22" r="2.5" fill="#fff"/>` : ''}
    `;
  } else if (speciesId === 'monstera') {
    canopy = `
      <path d="M150 80l-15-28M150 80l14-26M150 80V40" stroke="#3f704d" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="132" cy="48" rx="13" ry="9" transform="rotate(-24 132 48)" fill="${sp.color}"/>
      <ellipse cx="168" cy="49" rx="13" ry="9" transform="rotate(24 168 49)" fill="${sp.color}"/>
      <ellipse cx="150" cy="34" rx="14" ry="11" fill="${sp.accent}"/>
      ${s === 5 ? `<circle cx="150" cy="33" r="3.5" fill="#ffffff" opacity="0.65"/>` : ''}
    `;
  } else if (speciesId === 'pine') {
    canopy = `
      <rect x="147" y="62" width="6" height="19" fill="#6b4c3b"/>
      <polygon points="150,20 124,64 176,64" fill="${sp.color}"/>
      <polygon points="150,14 130,48 170,48" fill="${sp.accent}" opacity="0.9"/>
      ${s === 5 ? `<circle cx="150" cy="13" r="3" fill="#fde047"/>` : ''}
    `;
  } else if (speciesId === 'lotus') {
    canopy = `
      <path d="M150 80V48" stroke="#3b7a57" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="134" cy="64" rx="14" ry="4" fill="#10b981" opacity="0.85"/>
      <ellipse cx="166" cy="64" rx="14" ry="4" fill="#10b981" opacity="0.85"/>
      <ellipse cx="140" cy="44" rx="9" ry="14" transform="rotate(-22 140 44)" fill="${sp.color}"/>
      <ellipse cx="160" cy="44" rx="9" ry="14" transform="rotate(22 160 44)" fill="${sp.color}"/>
      <ellipse cx="150" cy="38" rx="9" ry="16" fill="${sp.accent}"/>
    `;
  } else {
    // Bonsai default
    canopy = `
      <path d="M150 80c-4-14 6-22-4-34m2 12c9-5 15-4 20-10" stroke="#6e4e3a" stroke-width="4.5" stroke-linecap="round" fill="none"/>
      <ellipse cx="139" cy="41" rx="16" ry="10" fill="${sp.color}"/>
      <ellipse cx="164" cy="46" rx="13" ry="8" fill="${sp.color}"/>
      <ellipse cx="149" cy="31" rx="15" ry="9" fill="${sp.accent}" opacity="0.9"/>
      ${s === 5 ? `<circle cx="136" cy="38" r="2.5" fill="#fde047"/><circle cx="162" cy="43" r="2.2" fill="#fde047"/>` : ''}
    `;
  }

  return `${pot}<g class="plant-sway-group">${canopy}</g>`;
}

export function renderPlantMiniSvg(speciesId, stage = 5) {
  return `<svg class="garden-card-svg" viewBox="96 8 108 98" aria-hidden="true">${renderPlantInnerMarkup(speciesId, stage)}</svg>`;
}

function renderExpeditionSvg(biomeId, progress) {
  const b = EXPEDITION_BIOMES.find((item) => item.id === biomeId) || EXPEDITION_BIOMES[0];
  const pct = Math.max(0, Math.min(1, progress));
  const hikerX = 24 + pct * 232;
  const hikerY = 82 - pct * 22;

  let landmark = '';
  if (biomeId === 'kyoto') {
    landmark = `<path d="M254 52h24M258 52v14M274 52v14M256 57h20" stroke="#ef4444" stroke-width="2.6" stroke-linecap="round"/>`;
  } else if (biomeId === 'desert') {
    landmark = `<circle cx="48" cy="24" r="2" fill="#fde68a"/><circle cx="102" cy="18" r="1.6" fill="#fff"/><circle cx="212" cy="22" r="2" fill="#fde68a"/><path d="M262 60l6-14 6 14z" fill="#f59e0b"/>`;
  } else if (biomeId === 'lunar') {
    landmark = `<circle cx="52" cy="24" r="9" fill="#38bdf8" opacity="0.75"/><circle cx="160" cy="16" r="1.5" fill="#fff"/><circle cx="220" cy="26" r="1.5" fill="#fff"/><rect x="260" y="50" width="16" height="12" rx="3" fill="#e2e8f0"/><path d="M268 44v6" stroke="#38bdf8" stroke-width="2"/>`;
  } else {
    landmark = `<path d="M262 62v-16l13 5-13 5" stroke="#e86f3a" stroke-width="2.2" fill="#e86f3a" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  return `
    <defs>
      <linearGradient id="expSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${b.skyA}"/>
        <stop offset="100%" stop-color="${b.skyB}"/>
      </linearGradient>
    </defs>
    <rect x="-140" y="0" width="580" height="112" fill="url(#expSky)"/>
    <g class="parallax-far" opacity="0.45">
      <polygon points="-130,94 -55,44 20,94" fill="#ffffff" opacity="0.18"/>
      <polygon points="-20,90 45,38 110,90" fill="#ffffff" opacity="0.22"/>
      <polygon points="85,90 165,30 245,90" fill="#ffffff" opacity="0.22"/>
      <polygon points="210,90 285,36 355,90" fill="#ffffff" opacity="0.22"/>
      <polygon points="315,92 390,42 460,92" fill="#ffffff" opacity="0.18"/>
    </g>
    <g class="parallax-mid" opacity="0.72">
      <polygon points="-120,102 -30,58 60,102" fill="${b.ground}"/>
      <polygon points="-10,98 70,54 150,98" fill="${b.ground}"/>
      <polygon points="120,98 215,48 310,98" fill="${b.ground}"/>
      <polygon points="260,102 355,52 450,102" fill="${b.ground}"/>
    </g>
    <path d="M-140 99 Q140 72 440 53 L440 112 L-140 112 Z" fill="${b.ground}"/>
    ${landmark}
    <g transform="translate(${hikerX.toFixed(1)}, ${hikerY.toFixed(1)})">
      <circle cx="0" cy="-12" r="4.2" fill="#ffffff"/>
      <path d="M0-8v9m0-6l-4 4m4-4l4 4m-4 5l-3 6m3-6l3 6" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
    </g>
  `;
}

function renderCompanionSvg(creatureId, activity, accessories = []) {
  let body = '';
  if (creatureId === 'cat') {
    body = `
      <polygon points="128,44 134,26 144,40" fill="#64748b"/>
      <polygon points="172,44 166,26 156,40" fill="#64748b"/>
      <circle cx="150" cy="52" r="20" fill="#94a3b8"/>
      <ellipse cx="150" cy="76" rx="22" ry="15" fill="#94a3b8"/>
    `;
  } else if (creatureId === 'spirit') {
    body = `
      <path d="M128 84c0-32 10-48 22-48s22 16 22 48z" fill="#e2e8f0"/>
      <circle cx="150" cy="52" r="18" fill="#f8fafc"/>
      <circle cx="150" cy="30" r="4" fill="#38bdf8"/>
    `;
  } else {
    // Fox default
    body = `
      <polygon points="128,44 132,24 145,40" fill="#e86f3a"/>
      <polygon points="172,44 168,24 155,40" fill="#e86f3a"/>
      <circle cx="150" cy="52" r="20" fill="#e86f3a"/>
      <path d="M133 56c6 8 28 8 34 0c-4 11-30 11-34 0Z" fill="#faf3eb"/>
      <ellipse cx="150" cy="77" rx="22" ry="14" fill="#c85727"/>
    `;
  }

  const eyes = `
    <circle cx="142" cy="50" r="2.3" fill="#18181b"/>
    <circle cx="158" cy="50" r="2.3" fill="#18181b"/>
    <ellipse cx="150" cy="55" rx="2.5" ry="1.8" fill="#18181b"/>
  `;

  // Accessories rendered live over SVG
  const accLayer = [
    accessories.includes('hat')
      ? `<path d="M132 35h36l-18-17z" fill="#6366f1"/><rect x="128" y="34" width="44" height="4" rx="2" fill="#4f46e5"/>`
      : '',
    accessories.includes('headphones')
      ? `<path d="M129 50a21 21 0 0 1 42 0" stroke="#0f172a" stroke-width="3.5" fill="none"/><rect x="125" y="45" width="6" height="12" rx="3" fill="#38bdf8"/><rect x="169" y="45" width="6" height="12" rx="3" fill="#38bdf8"/>`
      : '',
    accessories.includes('glasses')
      ? `<circle cx="142" cy="50" r="5.5" stroke="#1e293b" stroke-width="1.8" fill="rgba(255,255,255,0.22)"/><circle cx="158" cy="50" r="5.5" stroke="#1e293b" stroke-width="1.8" fill="rgba(255,255,255,0.22)"/><line x1="147.5" y1="50" x2="152.5" y2="50" stroke="#1e293b" stroke-width="1.8"/>`
      : '',
    accessories.includes('scarf')
      ? `<rect x="133" y="64" width="34" height="7" rx="3.5" fill="#ec4899"/><path d="M156 69l6 12h-7l-4-12z" fill="#db2777"/>`
      : '',
    accessories.includes('mug')
      ? `<rect x="186" y="72" width="12" height="12" rx="3" fill="#f8fafc"/><path d="M198 75h3a2.5 2.5 0 0 1 0 5h-3" stroke="#f8fafc" stroke-width="1.8" fill="none"/>`
      : '',
  ].join('');

  // Cozy desk & activity props
  let prop = '';
  if (activity === 'reading') {
    prop = `<path d="M128 84h20l2-6h-22zm22 0h20l-2-6h-20z" fill="#faf3eb" stroke="#94a3b8" stroke-width="1"/>`;
  } else if (activity === 'writing') {
    prop = `<rect x="132" y="77" width="28" height="9" rx="1.5" fill="#faf3eb"/><path d="M164 81l9-9" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (activity === 'knitting') {
    prop = `<circle cx="138" cy="79" r="6" fill="#ec4899"/><path d="M152 84l14-12M152 72l14 12" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>`;
  } else {
    prop = `<rect x="142" y="75" width="14" height="11" rx="3" fill="#f8fafc"/><path class="steam-wisp" d="M146 72c-2-3 2-5 0-8M152 72c-2-3 2-5 0-8" stroke="#cbd5e1" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  }

  return `
    <rect x="70" y="84" width="160" height="18" rx="6" fill="rgba(120, 90, 68, 0.55)"/>
    ${body}
    ${eyes}
    ${accLayer}
    ${prop}
  `;
}

function renderRpgBossSvg(bossId, bossHpPct, completed) {
  const boss = RPG_BOSSES.find((b) => b.id === bossId) || RPG_BOSSES[0];
  const hero = `
    <g transform="translate(58, 58)">
      <circle cx="0" cy="-16" r="8" fill="#f8fafc"/>
      <path d="M-9 22V-5h18v27z" rx="4" fill="#38bdf8"/>
      <path d="M11 4l16-12" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>
      <rect x="-15" y="-2" width="8" height="15" rx="3" fill="#f59e0b"/>
    </g>
  `;

  if (completed) {
    return `
      ${hero}
      <g transform="translate(216, 62)">
        <rect x="-22" y="-8" width="44" height="26" rx="5" fill="#d97706" stroke="#fde047" stroke-width="2"/>
        <rect x="-22" y="-8" width="44" height="8" rx="3" fill="#f59e0b"/>
        <circle cx="0" cy="4" r="4" fill="#fef08a"/>
      </g>
    `;
  }

  let monster = '';
  if (bossId === 'procrastination_golem') {
    monster = `
      <rect x="194" y="28" width="44" height="52" rx="10" fill="${boss.color}"/>
      <rect x="204" y="42" width="8" height="6" fill="#fef08a"/>
      <rect x="220" y="42" width="8" height="6" fill="#fef08a"/>
    `;
  } else if (bossId === 'notification_hydra') {
    monster = `
      <circle cx="202" cy="40" r="11" fill="${boss.color}"/>
      <circle cx="220" cy="30" r="12" fill="${boss.color}"/>
      <circle cx="236" cy="42" r="11" fill="${boss.color}"/>
      <rect x="204" y="48" width="30" height="32" rx="12" fill="${boss.color}"/>
      <circle cx="220" cy="29" r="3" fill="#fff"/>
    `;
  } else {
    // Scroll dragon
    monster = `
      <path d="M196 42l22-16 20 14-6 38h-32z" fill="${boss.color}"/>
      <polygon points="196,34 186,20 206,28" fill="#fca5a5"/>
      <polygon points="236,34 246,20 226,28" fill="#fca5a5"/>
      <circle cx="210" cy="44" r="3" fill="#fef08a"/>
      <circle cx="224" cy="44" r="3" fill="#fef08a"/>
    `;
  }

  return `
    ${hero}
    <g class="boss-hover-group" opacity="${bossHpPct <= 0 ? '0.35' : '1'}">${monster}</g>
  `;
}

export function createSceneRenderer({
  t,
  getPrefs,
  getGamification,
  onSelectScene,
  onCycleOption,
}) {
  const cardEl = document.getElementById('gamified-scene-card');
  const tabsEl = document.getElementById('scene-theme-tabs');
  const optionBtn = document.getElementById('btn-scene-option');
  const svgEl = document.getElementById('scene-svg');
  const captionLeft = document.getElementById('scene-caption-left');
  const captionRight = document.getElementById('scene-caption-right');

  let lastCompanionMood = '';
  let lastSvgMarkup = '';
  let lastCaptionLeft = '';
  let lastCaptionRight = '';

  function setSvgIfChanged(markup) {
    if (markup !== lastSvgMarkup) {
      lastSvgMarkup = markup;
      svgEl.innerHTML = markup;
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

  tabsEl.querySelectorAll('[data-scene]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onSelectScene(btn.getAttribute('data-scene'));
    });
  });

  optionBtn.addEventListener('click', onCycleOption);

  function getPlantStage(state, progress) {
    if (state.status === 'idle') return 1;
    if (state.mode === 'flowtime') {
      const mins = (progress >= 0 ? progress : 0);
      if (mins < 0.2) return 1;
      if (mins < 0.45) return 2;
      if (mins < 0.7) return 3;
      if (mins < 0.95) return 4;
      return 5;
    }
    if (progress < 0.15) return 1;
    if (progress < 0.38) return 2;
    if (progress < 0.68) return 3;
    if (progress < 0.96) return 4;
    return 5;
  }

  function render(state, snapshot) {
    const prefs = getPrefs();
    if (!prefs.gamifiedSceneEnabled) {
      cardEl.hidden = true;
      return;
    }
    cardEl.hidden = false;

    const g = getGamification();
    const activeScene = g.activeScene;
    const isRunning = state.status === 'running';
    const isBreak = state.status === 'break';

    cardEl.classList.toggle('is-animating', isRunning);

    tabsEl.querySelectorAll('[data-scene]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-scene') === activeScene);
    });

    const progress = state.mode === 'flowtime'
      ? Math.min(1, (snapshot.liveFocusMs || 0) / (25 * 60_000))
      : Math.max(0, Math.min(1, snapshot.progress || 0));

    if (activeScene === 'botany') {
      const stage = getPlantStage(state, progress);
      optionBtn.hidden = false;
      optionBtn.textContent = t(`species.${g.selectedSpecies}`);
      setSvgIfChanged(renderPlantInnerMarkup(g.selectedSpecies, stage));
      const rightHtml = isBreak
        ? `<span class="scene-status-pill">${t('scene.breakSafe')}</span>`
        : `<span>${Math.round(progress * 100)}%</span>`;
      setCaptionsIfChanged(`${t(`species.${g.selectedSpecies}`)} · ${t(`scene.stage.${stage}`)}`, rightHtml);
    } else if (activeScene === 'expedition') {
      const steppedProgress = Math.round(progress * 100) / 100;
      optionBtn.hidden = false;
      optionBtn.textContent = t(`biome.${g.selectedBiome}`);
      setSvgIfChanged(renderExpeditionSvg(g.selectedBiome, steppedProgress));
      setCaptionsIfChanged(t(`biome.${g.selectedBiome}`), `<span>${Math.round(progress * 100)}%</span>`);
    } else if (activeScene === 'companion') {
      optionBtn.hidden = false;
      optionBtn.textContent = `${t(`creature.${g.selectedCreature}`)} · ${t(`activity.${g.companionActivity}`)}`;
      setSvgIfChanged(renderCompanionSvg(g.selectedCreature, g.companionActivity, g.equippedAccessories));
      const moodKey = isBreak
        ? 'companion.break'
        : isRunning
          ? 'companion.running'
          : lastCompanionMood || 'companion.idle';
      setCaptionsIfChanged(t(moodKey), '');
    } else {
      optionBtn.hidden = true;
      const boss = RPG_BOSSES[g.activeBossIndex % RPG_BOSSES.length];
      const hpPct = state.status === 'idle' ? 100 : Math.max(0, Math.round((1 - progress) * 100));
      setSvgIfChanged(renderRpgBossSvg(boss.id, hpPct, false));
      const rightHtml = `
        <div style="display:inline-flex;align-items:center;gap:7px;">
          <span>${t('boss.hp', { pct: hpPct })}</span>
          <div class="boss-hp-track"><div class="boss-hp-fill" style="width:${hpPct}%;"></div></div>
        </div>
      `;
      setCaptionsIfChanged(t(`boss.${boss.id}`), rightHtml);
    }
  }

  function flashCompleted() {
    lastCompanionMood = 'companion.completed';
    setTimeout(() => {
      lastCompanionMood = '';
    }, 6000);
  }

  return { render, flashCompleted };
}
