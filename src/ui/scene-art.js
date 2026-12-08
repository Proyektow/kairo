import { PLANT_SPECIES, EXPEDITION_BIOMES, RPG_BOSSES } from '../core/gamification.js';

let miniUid = 0;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hexToRgb(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hexA, hexB, t) {
  const k = clamp(t, 0, 1);
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return `rgb(${r},${g},${b})`;
}

function interpolateStops(phases, progress) {
  const p = clamp(progress, 0, 1);
  if (p <= phases[0].at) return phases[0];
  for (let i = 0; i < phases.length - 1; i += 1) {
    const a = phases[i];
    const b = phases[i + 1];
    if (p <= b.at) {
      const localT = (p - a.at) / Math.max(0.0001, b.at - a.at);
      return {
        top: mixHex(a.top, b.top, localT),
        mid: mixHex(a.mid, b.mid, localT),
        bot: mixHex(a.bot, b.bot, localT),
        sun: mixHex(a.sun, b.sun, localT),
      };
    }
  }
  return phases[phases.length - 1];
}

/* ==========================================================================
   1. BOTANY (Detailed Pot, Sunbeams, 5-Stage Botanical Architecture & Bloom)
   ========================================================================== */

const POT_PALETTES = {
  bonsai: { rimHi: '#95b8a4', bodyA: '#5f8b75', bodyB: '#355447', bodyC: '#1f362d' },
  cactus: { rimHi: '#e79873', bodyA: '#d4744d', bodyB: '#a64d2e', bodyC: '#6c2f1b' },
  sakura: { rimHi: '#d8b4fe', bodyA: '#9f6fb3', bodyB: '#6d4482', bodyC: '#422652' },
  monstera: { rimHi: '#f0dec2', bodyA: '#d6bc98', bodyB: '#9e8260', bodyC: '#614b34' },
  pine: { rimHi: '#93c5fd', bodyA: '#4a75a8', bodyB: '#2b4a73', bodyC: '#162a47' },
  lotus: { rimHi: '#7dd3fc', bodyA: '#2a91a8', bodyB: '#166178', bodyC: '#0b3a4b' },
};

function renderBotanyDefs(p, speciesId) {
  const sp = PLANT_SPECIES.find((s) => s.id === speciesId) || PLANT_SPECIES[0];
  const pot = POT_PALETTES[speciesId] || POT_PALETTES.bonsai;

  const skyThemes = {
    sakura: ['#24172b', '#412545', '#683856'],
    cactus: ['#2b1a16', '#4a2920', '#6d3e2c'],
    pine: ['#10212e', '#1b384b', '#275166'],
    lotus: ['#122238', '#1f3958', '#2c5372'],
    monstera: ['#10241d', '#1c3f32', '#285a47'],
    bonsai: ['#13241f', '#213f36', '#2e5749'],
  };
  const [skyA, skyB, skyC] = skyThemes[speciesId] || skyThemes.bonsai;

  return `
    <defs>
      <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyA}"/>
        <stop offset="55%" stop-color="${skyB}"/>
        <stop offset="100%" stop-color="${skyC}"/>
      </linearGradient>
      <linearGradient id="${p}sunbeam" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#fde68a" stop-opacity="0.32"/>
        <stop offset="65%" stop-color="#fef3c7" stop-opacity="0.09"/>
        <stop offset="100%" stop-color="#fef3c7" stop-opacity="0"/>
      </linearGradient>
      <radialGradient id="${p}aura" cx="50%" cy="44%" r="48%">
        <stop offset="0%" stop-color="#fde047" stop-opacity="0.48"/>
        <stop offset="55%" stop-color="${sp.accent}" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="${sp.accent}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${p}table" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#6b4732"/>
        <stop offset="22%" stop-color="#4e3222"/>
        <stop offset="100%" stop-color="#2c1a10"/>
      </linearGradient>
      <linearGradient id="${p}pot" x1="0" y1="0" x2="1" y2="0.15">
        <stop offset="0%" stop-color="${pot.bodyB}"/>
        <stop offset="24%" stop-color="${pot.bodyA}"/>
        <stop offset="62%" stop-color="${pot.bodyB}"/>
        <stop offset="100%" stop-color="${pot.bodyC}"/>
      </linearGradient>
      <linearGradient id="${p}potRim" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="${pot.bodyA}"/>
        <stop offset="28%" stop-color="${pot.rimHi}"/>
        <stop offset="72%" stop-color="${pot.bodyA}"/>
        <stop offset="100%" stop-color="${pot.bodyC}"/>
      </linearGradient>
      <radialGradient id="${p}soil" cx="44%" cy="38%" r="60%">
        <stop offset="0%" stop-color="#5c4033"/>
        <stop offset="55%" stop-color="#3c261c"/>
        <stop offset="100%" stop-color="#1e120d"/>
      </radialGradient>
      <linearGradient id="${p}bark" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#8c6249"/>
        <stop offset="45%" stop-color="#694531"/>
        <stop offset="100%" stop-color="#3d2518"/>
      </linearGradient>
      <linearGradient id="${p}leafRich" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${sp.accent}"/>
        <stop offset="50%" stop-color="${sp.color}"/>
        <stop offset="100%" stop-color="#0f3d28"/>
      </linearGradient>
      <linearGradient id="${p}leafBright" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0%" stop-color="#bbf7d0"/>
        <stop offset="45%" stop-color="${sp.accent}"/>
        <stop offset="100%" stop-color="${sp.color}"/>
      </linearGradient>
      <radialGradient id="${p}blossom" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#fff1f2"/>
        <stop offset="55%" stop-color="${sp.accent}"/>
        <stop offset="100%" stop-color="${sp.color}"/>
      </radialGradient>
      <radialGradient id="${p}goldGlow" cx="45%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#fef9c3"/>
        <stop offset="55%" stop-color="#facc15"/>
        <stop offset="100%" stop-color="#ca8a04"/>
      </radialGradient>
      <filter id="${p}shadow" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#040806" flood-opacity="0.48"/>
      </filter>
      <filter id="${p}glow" x="-35%" y="-35%" width="170%" height="170%">
        <feGaussianBlur stdDeviation="5" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>
  `;
}

function renderPotAndSoil(p) {
  return `
    <ellipse cx="200" cy="197" rx="56" ry="9" fill="#080d0b" opacity="0.52"/>
    <g filter="url(#${p}shadow)">
      <path d="M151 155 C153 176, 159 194, 166 196 L234 196 C241 194, 247 176, 249 155 Z" fill="url(#${p}pot)"/>
      <path d="M161 157 C163 176, 166 189, 171 194 L177 194 C173 189, 170 176, 169 157 Z" fill="#ffffff" opacity="0.16"/>
      <path d="M236 156 C234 175, 229 189, 224 195 L234 195 C240 190, 245 174, 247 156 Z" fill="#000000" opacity="0.2"/>
      <rect x="145" y="143" width="110" height="14" rx="5" fill="url(#${p}potRim)"/>
      <line x1="149" y1="145.5" x2="251" y2="145.5" stroke="#ffffff" stroke-opacity="0.28" stroke-width="1.5" stroke-linecap="round"/>
      <ellipse cx="200" cy="145" rx="46" ry="7.2" fill="#170d08"/>
      <path d="M156 146 Q200 132 244 146 Q200 153 156 146 Z" fill="url(#${p}soil)"/>
      <circle cx="177" cy="144" r="1.4" fill="#7c5642"/>
      <circle cx="191" cy="141" r="1.2" fill="#6b4634"/>
      <circle cx="212" cy="142" r="1.5" fill="#7c5642"/>
      <circle cx="225" cy="145" r="1.3" fill="#543526"/>
    </g>
  `;
}

function renderDetailedLeaf(p, cx, cy, scale, rotDeg, bright = false) {
  const fill = bright ? `url(#${p}leafBright)` : `url(#${p}leafRich)`;
  return `
    <g transform="translate(${cx}, ${cy}) rotate(${rotDeg}) scale(${scale})">
      <path d="M0 0 C-9 -8, -10 -22, 0 -30 C10 -22, 9 -8, 0 0 Z" fill="${fill}"/>
      <path d="M0 -2 C0 -10, 0 -19, 0 -27" stroke="#ecfdf5" stroke-opacity="0.55" stroke-width="1.1" fill="none" stroke-linecap="round"/>
      <path d="M0 -10 L-4.5 -14 M0 -16 L4.5 -20 M0 -15 L-4 -19" stroke="#ecfdf5" stroke-opacity="0.35" stroke-width="0.9" fill="none" stroke-linecap="round"/>
    </g>
  `;
}

function renderMultiPetalFlower(p, cx, cy, scale = 1, coreColor = '#facc15') {
  return `
    <g transform="translate(${cx}, ${cy}) scale(${scale})">
      <ellipse cx="0" cy="-7" rx="4.2" ry="6.2" fill="url(#${p}blossom)"/>
      <ellipse cx="6.6" cy="-2.2" rx="4.2" ry="6.2" transform="rotate(72 6.6 -2.2)" fill="url(#${p}blossom)"/>
      <ellipse cx="4.1" cy="5.6" rx="4.2" ry="6.2" transform="rotate(144 4.1 5.6)" fill="url(#${p}blossom)"/>
      <ellipse cx="-4.1" cy="5.6" rx="4.2" ry="6.2" transform="rotate(-144 -4.1 5.6)" fill="url(#${p}blossom)"/>
      <ellipse cx="-6.6" cy="-2.2" rx="4.2" ry="6.2" transform="rotate(-72 -6.6 -2.2)" fill="url(#${p}blossom)"/>
      <circle cx="0" cy="0" r="3.4" fill="${coreColor}"/>
      <circle cx="-1" cy="-1" r="1.2" fill="#ffffff" opacity="0.8"/>
    </g>
  `;
}

function renderPlantSpeciesMarkup(p, speciesId, stage = 5) {
  const s = clamp(Math.round(stage), 1, 5);
  const potSvg = renderPotAndSoil(p);

  if (s === 1) {
    // Stage 1: Seed nestled organically in earth with dew highlight
    return `
      ${potSvg}
      <g filter="url(#${p}shadow)">
        <path d="M192 141 C192 132, 200 125, 204 128 C210 132, 209 142, 200 144 C194 145, 192 143, 192 141 Z" fill="url(#${p}leafRich)"/>
        <ellipse cx="198" cy="133" rx="2.2" ry="1.3" transform="rotate(-25 198 133)" fill="#ffffff" opacity="0.65"/>
        <circle cx="204" cy="139" r="1.1" fill="#ecfdf5" opacity="0.75"/>
      </g>
    `;
  }

  if (s === 2) {
    // Stage 2: Supple curved stem + 2 distinct veined cotyledon leaves
    return `
      ${potSvg}
      <g class="sway-trunk" style="transform-origin: 200px 144px;">
        <path d="M200 144 C198 130, 202 120, 200 108" stroke="url(#${p}leafRich)" stroke-width="4.2" fill="none" stroke-linecap="round"/>
        ${renderDetailedLeaf(p, 199, 114, 0.92, -52, true)}
        ${renderDetailedLeaf(p, 201, 112, 0.88, 48, false)}
        <circle cx="200" cy="107" r="2.2" fill="#d9f99d"/>
      </g>
    `;
  }

  if (s === 3) {
    // Stage 3: Emerging structure distinct to each species
    let sapling = '';
    if (speciesId === 'cactus') {
      sapling = `
        <path d="M190 144 C190 118, 192 98, 200 98 C208 98, 210 118, 210 144 Z" fill="url(#${p}leafRich)"/>
        <path d="M195 144 C195 120, 197 101, 200 100" stroke="#bef264" stroke-opacity="0.35" stroke-width="1.3" fill="none"/>
        <path d="M191 124 C182 124, 179 117, 180 111" stroke="url(#${p}leafBright)" stroke-width="6.5" stroke-linecap="round" fill="none"/>
        <circle cx="200" cy="96" r="3" fill="url(#${p}blossom)"/>
      `;
    } else if (speciesId === 'monstera') {
      sapling = `
        <path d="M200 144 C194 128, 184 118, 180 106" stroke="#2f7a54" stroke-width="3.2" fill="none" stroke-linecap="round"/>
        <path d="M200 144 C205 124, 214 114, 217 100" stroke="#2f7a54" stroke-width="3.4" fill="none" stroke-linecap="round"/>
        ${renderDetailedLeaf(p, 180, 108, 1.05, -26, true)}
        ${renderDetailedLeaf(p, 217, 102, 1.15, 22, false)}
      `;
    } else if (speciesId === 'sakura') {
      sapling = `
        <path d="M200 144 C196 124, 206 112, 198 94 M199 116 C210 109, 216 104, 221 98" stroke="url(#${p}bark)" stroke-width="5.2" fill="none" stroke-linecap="round"/>
        <circle cx="197" cy="92" r="5" fill="url(#${p}blossom)"/>
        <circle cx="222" cy="97" r="4.5" fill="url(#${p}blossom)"/>
        ${renderDetailedLeaf(p, 189, 108, 0.72, -40, true)}
      `;
    } else if (speciesId === 'pine') {
      sapling = `
        <path d="M200 144 L200 100" stroke="url(#${p}bark)" stroke-width="5" stroke-linecap="round"/>
        <path d="M174 126 Q200 114 226 126 Q206 102 200 94 Q194 102 174 126 Z" fill="url(#${p}leafRich)"/>
        <path d="M182 108 Q200 98 218 108 Q204 88 200 82 Q196 88 182 108 Z" fill="url(#${p}leafBright)"/>
      `;
    } else if (speciesId === 'lotus') {
      sapling = `
        <ellipse cx="180" cy="134" rx="18" ry="6.5" fill="url(#${p}leafRich)"/>
        <ellipse cx="221" cy="135" rx="17" ry="6" fill="url(#${p}leafBright)"/>
        <path d="M200 144 C199 124, 201 112, 200 96" stroke="#2c8f6e" stroke-width="3.4" fill="none" stroke-linecap="round"/>
        <path d="M193 98 C193 84, 200 79, 200 79 C200 79, 207 84, 207 98 C203 102, 197 102, 193 98 Z" fill="url(#${p}blossom)"/>
      `;
    } else {
      // Bonsai sapling
      sapling = `
        <path d="M200 144 C191 128, 211 116, 198 98 M201 118 C212 114, 218 108, 222 102" stroke="url(#${p}bark)" stroke-width="6.5" fill="none" stroke-linecap="round"/>
        <ellipse cx="195" cy="94" rx="22" ry="11" fill="url(#${p}leafRich)"/>
        <ellipse cx="222" cy="99" rx="14" ry="8" fill="url(#${p}leafBright)"/>
      `;
    }

    return `${potSvg}<g class="sway-trunk" style="transform-origin: 200px 144px;">${sapling}</g>`;
  }

  // Stage 4 (Full Canopy) & Stage 5 (Full Bloom + Radiant Warm Aura)
  const isBloom = s === 5;
  const bloomAura = isBloom ? `<circle cx="200" cy="88" r="78" fill="url(#${p}aura)" filter="url(#${p}glow)"/>` : '';
  let crownSvg = '';

  if (speciesId === 'cactus') {
    crownSvg = `
      <g class="sway-trunk" style="transform-origin: 200px 144px;" filter="url(#${p}shadow)">
        <path d="M185 144 C184 96, 186 58, 200 58 C214 58, 216 96, 215 144 Z" fill="url(#${p}leafRich)"/>
        <path d="M185 114 C166 114, 159 102, 160 84 C161 75, 173 75, 174 84 C174 96, 177 100, 185 100 Z" fill="url(#${p}leafRich)"/>
        <path d="M215 104 C234 104, 241 92, 240 74 C239 65, 227 65, 226 74 C226 86, 223 90, 215 90 Z" fill="url(#${p}leafBright)"/>
        <path d="M194 143 C194 102, 195 62, 198 60 M205 143 C205 102, 205 63, 202 60" stroke="#ecfccb" stroke-opacity="0.32" stroke-width="1.3" fill="none"/>
        <g stroke="#fef9c3" stroke-opacity="0.72" stroke-width="1.1" stroke-linecap="round">
          <path d="M187 82l-4-2 M213 78l4-2 M186 105l-4-1 M214 118l4-1 M161 84l-3-2 M239 74l3-2"/>
        </g>
        ${isBloom ? `
          <g class="sway-bloom" style="transform-origin: 200px 58px;">
            ${renderMultiPetalFlower(p, 200, 53, 1.05)}
            ${renderMultiPetalFlower(p, 167, 74, 0.72)}
            ${renderMultiPetalFlower(p, 233, 64, 0.78)}
          </g>
        ` : ''}
      </g>
    `;
  } else if (speciesId === 'sakura') {
    crownSvg = `
      <g class="sway-trunk" style="transform-origin: 200px 144px;" filter="url(#${p}shadow)">
        <path d="M200 144 C194 122, 184 105, 174 84 C168 72, 160 66, 148 56" stroke="url(#${p}bark)" stroke-width="9" fill="none" stroke-linecap="round"/>
        <path d="M191 118 C206 103, 222 92, 248 76" stroke="url(#${p}bark)" stroke-width="6.5" fill="none" stroke-linecap="round"/>
        <path d="M182 95 C196 76, 204 64, 212 46" stroke="url(#${p}bark)" stroke-width="5" fill="none" stroke-linecap="round"/>
        <g class="sway-branch-a" style="transform-origin: 174px 84px;">
          <ellipse cx="152" cy="64" rx="28" ry="18" fill="url(#${p}blossom)" opacity="0.92"/>
          <ellipse cx="176" cy="54" rx="24" ry="16" fill="url(#${p}blossom)"/>
        </g>
        <g class="sway-branch-b" style="transform-origin: 222px 92px;">
          <ellipse cx="218" cy="50" rx="29" ry="19" fill="url(#${p}blossom)"/>
          <ellipse cx="246" cy="74" rx="25" ry="16" fill="url(#${p}blossom)" opacity="0.92"/>
        </g>
        ${isBloom ? `
          <g class="sway-bloom" style="transform-origin: 200px 60px;">
            ${renderMultiPetalFlower(p, 152, 58, 0.85)}
            ${renderMultiPetalFlower(p, 198, 44, 1.0)}
            ${renderMultiPetalFlower(p, 228, 56, 0.9)}
            ${renderMultiPetalFlower(p, 250, 74, 0.78)}
            ${renderMultiPetalFlower(p, 172, 74, 0.72)}
            <ellipse cx="138" cy="96" rx="3.2" ry="1.8" transform="rotate(28 138 96)" fill="#fbcfe8"/>
            <ellipse cx="264" cy="105" rx="3" ry="1.7" transform="rotate(-35 264 105)" fill="#fda4af"/>
          </g>
        ` : ''}
      </g>
    `;
  } else if (speciesId === 'monstera') {
    crownSvg = `
      <g class="sway-trunk" style="transform-origin: 200px 144px;" filter="url(#${p}shadow)">
        <path d="M200 144 C188 122, 166 108, 152 86" stroke="#226646" stroke-width="4.2" fill="none" stroke-linecap="round"/>
        <path d="M200 144 C212 120, 234 108, 248 88" stroke="#226646" stroke-width="4.2" fill="none" stroke-linecap="round"/>
        <path d="M200 144 C198 112, 200 84, 200 58" stroke="#2d7d57" stroke-width="4.8" fill="none" stroke-linecap="round"/>
        <g class="sway-branch-a" style="transform-origin: 184px 114px;">
          <path d="M150 92 C128 84, 128 54, 155 56 C178 58, 178 90, 150 92 Z" fill="url(#${p}leafRich)"/>
          <path d="M152 89 C153 76, 153 66, 155 58" stroke="#bbf7d0" stroke-opacity="0.45" stroke-width="1.3" fill="none"/>
          <path d="M140 72 L150 75 M166 74 L155 76" stroke="#18362a" stroke-width="2.1" stroke-linecap="round"/>
        </g>
        <g class="sway-branch-b" style="transform-origin: 216px 114px;">
          <path d="M250 94 C272 86, 272 56, 245 58 C222 60, 222 92, 250 94 Z" fill="url(#${p}leafRich)"/>
          <path d="M248 91 C247 78, 247 68, 245 60" stroke="#bbf7d0" stroke-opacity="0.45" stroke-width="1.3" fill="none"/>
          <path d="M260 74 L250 77 M234 75 L245 78" stroke="#18362a" stroke-width="2.1" stroke-linecap="round"/>
        </g>
        <g class="sway-bloom" style="transform-origin: 200px 92px;">
          <path d="M200 94 C174 88, 168 42, 200 36 C232 42, 226 88, 200 94 Z" fill="url(#${p}leafBright)"/>
          <path d="M200 90 L200 40" stroke="#ecfdf5" stroke-opacity="0.55" stroke-width="1.5" fill="none"/>
          <path d="M180 58 L195 62 M220 58 L205 62 M183 72 L196 74" stroke="#18362a" stroke-width="2.4" stroke-linecap="round"/>
          ${isBloom ? `
            <path d="M198 112 C192 94, 198 76, 204 76 C210 76, 212 96, 200 112 Z" fill="#fef3c7"/>
            <line x1="203" y1="80" x2="201" y2="104" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
          ` : ''}
        </g>
      </g>
    `;
  } else if (speciesId === 'pine') {
    crownSvg = `
      <g class="sway-trunk" style="transform-origin: 200px 144px;" filter="url(#${p}shadow)">
        <path d="M195 144 L197 96 L203 96 L205 144 Z" fill="url(#${p}bark)"/>
        <path d="M150 124 Q200 108 250 124 Q216 92 200 84 Q184 92 150 124 Z" fill="url(#${p}leafRich)"/>
        <path d="M160 100 Q200 86 240 100 Q212 68 200 60 Q188 68 160 100 Z" fill="url(#${p}leafRich)"/>
        <path d="M172 76 Q200 64 228 76 Q208 46 200 36 Q192 46 172 76 Z" fill="url(#${p}leafBright)"/>
        ${isBloom ? `
          <g class="sway-bloom" style="transform-origin: 200px 60px;">
            <ellipse cx="182" cy="108" rx="4.2" ry="6.2" transform="rotate(14 182 108)" fill="#b45309"/>
            <ellipse cx="218" cy="92" rx="4" ry="5.8" transform="rotate(-14 218 92)" fill="#d97706"/>
            <circle cx="200" cy="34" r="4.5" fill="url(#${p}goldGlow)" filter="url(#${p}glow)"/>
          </g>
        ` : ''}
      </g>
    `;
  } else if (speciesId === 'lotus') {
    crownSvg = `
      <g class="sway-trunk" style="transform-origin: 200px 144px;" filter="url(#${p}shadow)">
        <ellipse cx="174" cy="136" rx="26" ry="8.5" fill="url(#${p}leafRich)"/>
        <ellipse cx="226" cy="136" rx="25" ry="8" fill="url(#${p}leafBright)"/>
        <path d="M200 144 C198 118, 202 102, 200 76" stroke="#15803d" stroke-width="4" fill="none" stroke-linecap="round"/>
        <g class="sway-bloom" style="transform-origin: 200px 80px;">
          <path d="M196 86 C168 80, 162 56, 180 54 C190 54, 196 72, 200 84 Z" fill="url(#${p}blossom)"/>
          <path d="M204 86 C232 80, 238 56, 220 54 C210 54, 204 72, 200 84 Z" fill="url(#${p}blossom)"/>
          <path d="M197 84 C178 68, 180 42, 194 42 C200 44, 201 66, 200 84 Z" fill="url(#${p}blossom)"/>
          <path d="M203 84 C222 68, 220 42, 206 42 C200 44, 199 66, 200 84 Z" fill="url(#${p}blossom)"/>
          <path d="M200 84 C188 64, 190 36, 200 32 C210 36, 212 64, 200 84 Z" fill="#fdf2f8"/>
          ${isBloom ? `
            <ellipse cx="200" cy="58" rx="6.5" ry="3.8" fill="url(#${p}goldGlow)" filter="url(#${p}glow)"/>
            <circle cx="197" cy="57" r="1.2" fill="#fff"/>
            <circle cx="203" cy="57" r="1.2" fill="#fff"/>
          ` : ''}
        </g>
      </g>
    `;
  } else {
    // Bonsai rich tiered clouds + gnarled mossy bark
    crownSvg = `
      <g class="sway-trunk" style="transform-origin: 200px 144px;" filter="url(#${p}shadow)">
        <path d="M174 143 Q200 135 224 143 Q200 149 174 143 Z" fill="#4d7c0f" opacity="0.72"/>
        <path d="M200 143 C186 126, 214 114, 198 92 C191 82, 178 79, 166 72" stroke="url(#${p}bark)" stroke-width="11" fill="none" stroke-linecap="round"/>
        <path d="M201 114 C216 106, 228 99, 238 88" stroke="url(#${p}bark)" stroke-width="7.5" fill="none" stroke-linecap="round"/>
        <path d="M196 92 C199 78, 202 68, 202 58" stroke="url(#${p}bark)" stroke-width="6.5" fill="none" stroke-linecap="round"/>
        <g class="sway-branch-a" style="transform-origin: 170px 76px;">
          <ellipse cx="164" cy="74" rx="34" ry="15" fill="url(#${p}leafRich)"/>
          <ellipse cx="158" cy="68" rx="22" ry="10" fill="url(#${p}leafBright)" opacity="0.82"/>
        </g>
        <g class="sway-branch-b" style="transform-origin: 234px 90px;">
          <ellipse cx="238" cy="88" rx="29" ry="13" fill="url(#${p}leafRich)"/>
          <ellipse cx="235" cy="82" rx="19" ry="9" fill="url(#${p}leafBright)" opacity="0.82"/>
        </g>
        <g class="sway-bloom" style="transform-origin: 202px 60px;">
          <ellipse cx="204" cy="54" rx="36" ry="16" fill="url(#${p}leafRich)"/>
          <ellipse cx="201" cy="47" rx="25" ry="11" fill="url(#${p}leafBright)"/>
          ${isBloom ? `
            ${renderMultiPetalFlower(p, 192, 46, 0.72, '#fef08a')}
            ${renderMultiPetalFlower(p, 216, 52, 0.65, '#fef08a')}
            ${renderMultiPetalFlower(p, 158, 69, 0.65, '#fef08a')}
            ${renderMultiPetalFlower(p, 240, 84, 0.62, '#fef08a')}
          ` : ''}
        </g>
      </g>
    `;
  }

  return `${bloomAura}${potSvg}${crownSvg}`;
}

export function renderBotanySceneSvg(speciesId = 'bonsai', stage = 1) {
  const p = 'bot-';
  const s = clamp(Math.round(stage), 1, 5);
  return `
    ${renderBotanyDefs(p, speciesId)}
    <rect x="-40" y="0" width="480" height="220" fill="url(#${p}sky)"/>
    <polygon points="45,0 135,0 265,195 160,195" fill="url(#${p}sunbeam)"/>
    <polygon points="150,0 225,0 350,195 270,195" fill="url(#${p}sunbeam)"/>
    <circle cx="84" cy="52" r="24" fill="#fef3c7" opacity="0.08" filter="url(#${p}glow)"/>
    <circle cx="316" cy="64" r="18" fill="#fef3c7" opacity="0.09" filter="url(#${p}glow)"/>
    <rect x="-40" y="180" width="480" height="44" fill="url(#${p}table)"/>
    <line x1="-40" y1="180.5" x2="440" y2="180.5" stroke="#a67c5e" stroke-opacity="0.35" stroke-width="1.5"/>
    ${renderPlantSpeciesMarkup(p, speciesId, s)}
  `;
}

export function renderPlantMiniSvg(speciesId = 'bonsai', stage = 5) {
  miniUid += 1;
  const p = `mini-${miniUid}-`;
  return `
    <svg class="garden-card-svg" viewBox="96 22 208 184" aria-hidden="true">
      ${renderBotanyDefs(p, speciesId)}
      ${renderPlantSpeciesMarkup(p, speciesId, stage)}
    </svg>
  `;
}

/* ==========================================================================
   2. EXPEDITION (Dynamic Sky by Timer Progress + 4 Real Parallax Layers)
   ========================================================================== */

const EXPEDITION_SKY_CURVES = {
  alpine: [
    { at: 0.0, top: '#2b244d', mid: '#8e4d73', bot: '#f5a673', sun: '#fde68a' },
    { at: 0.35, top: '#134074', mid: '#2d74b3', bot: '#9ad3f5', sun: '#fef08a' },
    { at: 0.72, top: '#261f52', mid: '#a84364', bot: '#f58c42', sun: '#fed7aa' },
    { at: 1.0, top: '#060c24', mid: '#13214d', bot: '#293c6e', sun: '#e0f2fe' },
  ],
  kyoto: [
    { at: 0.0, top: '#311a3b', mid: '#8a3c63', bot: '#f29f97', sun: '#ffe4e6' },
    { at: 0.35, top: '#233c6e', mid: '#5671a8', bot: '#d8b4cb', sun: '#fef9c3' },
    { at: 0.72, top: '#2c173d', mid: '#9e3554', bot: '#f59e0b', sun: '#fde68a' },
    { at: 1.0, top: '#0a091f', mid: '#24173e', bot: '#462857', sun: '#fef3c7' },
  ],
  desert: [
    { at: 0.0, top: '#381e3b', mid: '#b54d47', bot: '#fbbf77', sun: '#fef08a' },
    { at: 0.35, top: '#1d4f7a', mid: '#4888ab', bot: '#f7c873', sun: '#fffbeb' },
    { at: 0.72, top: '#32143d', mid: '#9c2c44', bot: '#f97316', sun: '#fed7aa' },
    { at: 1.0, top: '#05081c', mid: '#161b47', bot: '#372b63', sun: '#fef08a' },
  ],
  lunar: [
    { at: 0.0, top: '#020617', mid: '#0b1838', bot: '#1b3159', sun: '#bae6fd' },
    { at: 0.5, top: '#03081a', mid: '#102447', bot: '#1e3a68', sun: '#e0f2fe' },
    { at: 1.0, top: '#020412', mid: '#0d1538', bot: '#24255c', sun: '#e0f2fe' },
  ],
};

export function renderExpeditionSceneSvg(biomeId = 'alpine', progress = 0) {
  const b = EXPEDITION_BIOMES.find((item) => item.id === biomeId) || EXPEDITION_BIOMES[0];
  const pct = clamp(progress, 0, 1);
  const p = 'exp-';

  const sky = interpolateStops(EXPEDITION_SKY_CURVES[b.id] || EXPEDITION_SKY_CURVES.alpine, pct);
  const orbX = 68 + pct * 255;
  const orbY = 128 - Math.sin(pct * Math.PI) * 86;
  const isNight = b.id === 'lunar' || pct >= 0.72;
  const starOpacity = b.id === 'lunar' ? 0.92 : clamp((pct - 0.62) * 2.8, 0, 0.92);

  // Hiker climbs upward-right along textured trail
  const hikerX = 58 + pct * 260;
  const hikerY = 178 - pct * 50;

  let farPeaks = '';
  let midTerrain = '';
  let foreground = '';

  if (b.id === 'kyoto') {
    farPeaks = `
      <polygon points="-40,165 65,92 170,165" fill="#4f3758"/>
      <polygon points="105,165 210,76 320,165" fill="#3b2645"/>
      <polygon points="196,95 210,76 226,95 218,91 210,97 203,91" fill="#f8fafc" opacity="0.9"/>
      <polygon points="270,165 375,95 470,165" fill="#4a3152"/>
    `;
    midTerrain = `
      <path d="M-80 176 Q40 138 165 152 T420 132 L460 220 L-80 220 Z" fill="#2a1b30"/>
      <g fill="#f472b6" opacity="0.88">
        <circle cx="88" cy="144" r="14"/><circle cx="104" cy="146" r="11"/>
        <circle cx="242" cy="142" r="16"/><circle cx="262" cy="144" r="12"/>
      </g>
      <!-- Pagoda silhouette -->
      <path d="M168 148h20l-2-28h-16z M162 136h32l-16-9z M164 126h28l-14-8z M167 116h22l-11-7z M178 103v6" fill="#1b1021"/>
    `;
    foreground = `
      <path d="M-40 198 Q160 165 440 120 L440 222 L-40 222 Z" fill="url(#${p}trail)"/>
      <!-- Vermilion Torii Goal Gate -->
      <g transform="translate(330, 82)" filter="url(#${p}shadow)">
        <path d="M-18 6 Q0 2 18 6 L16 11 Q0 8 -16 11 Z" fill="#dc2626"/>
        <rect x="-13" y="13" width="26" height="3.2" fill="#ef4444"/>
        <rect x="-10" y="9" width="4" height="36" fill="#b91c1c"/>
        <rect x="6" y="9" width="4" height="36" fill="#dc2626"/>
      </g>
    `;
  } else if (b.id === 'desert') {
    farPeaks = `
      <path d="M-40 162 L25 162 L40 112 L105 112 L120 162 L210 162 L225 104 L298 104 L315 162 L440 162 Z" fill="#7c2d12" opacity="0.78"/>
      <path d="M40 112 L68 112 L68 162 L25 162 Z" fill="#9a3412" opacity="0.65"/>
    `;
    midTerrain = `
      <path d="M-60 176 Q60 132 195 160 Q310 128 450 156 L450 220 L-60 220 Z" fill="#b45309"/>
      <path d="M-60 182 Q75 144 195 168 L195 220 L-60 220 Z" fill="#92400e" opacity="0.6"/>
    `;
    foreground = `
      <path d="M-40 198 Q165 168 440 124 L440 222 L-40 222 Z" fill="url(#${p}trail)"/>
      <!-- Desert Campfire & Palm Summit -->
      <g transform="translate(335, 102)" filter="url(#${p}shadow)">
        <path d="M0 32 C2 16, 4 8, 8 0" stroke="#78350f" stroke-width="3.2" fill="none"/>
        <path d="M8 0 Q-2 -6 -8 2 M8 0 Q20 -6 24 3 M8 0 Q10 -12 18 -10" stroke="#15803d" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <circle cx="-12" cy="29" r="5" fill="#fb923c" filter="url(#${p}glow)"/>
        <polygon points="-15,32 -12,22 -9,32" fill="#fef08a"/>
      </g>
    `;
  } else if (b.id === 'lunar') {
    farPeaks = `
      <polygon points="-40,164 45,98 125,152 195,88 275,148 355,94 450,164" fill="#1e293b"/>
      <polygon points="45,98 85,158 125,152" fill="#0f172a" opacity="0.8"/>
      <polygon points="195,88 235,148 275,148" fill="#0f172a" opacity="0.8"/>
    `;
    midTerrain = `
      <path d="M-60 176 Q105 142 230 162 T460 144 L460 220 L-60 220 Z" fill="#334155"/>
      <ellipse cx="135" cy="176" rx="22" ry="6" fill="#0f172a"/>
      <ellipse cx="268" cy="166" rx="18" ry="5" fill="#0f172a"/>
    `;
    foreground = `
      <path d="M-40 198 Q165 168 440 124 L440 222 L-40 222 Z" fill="url(#${p}trail)"/>
      <!-- Illuminated Lunar Habitat Dome -->
      <g transform="translate(332, 98)" filter="url(#${p}shadow)">
        <path d="M-18 30 A18 18 0 0 1 18 30 Z" fill="#38bdf8" opacity="0.72"/>
        <ellipse cx="0" cy="30" rx="21" ry="4" fill="#94a3b8"/>
        <rect x="-5" y="18" width="10" height="10" rx="2" fill="#fef08a" opacity="0.85"/>
        <line x1="0" y1="6" x2="0" y2="12" stroke="#e2e8f0" stroke-width="2"/>
        <circle cx="0" cy="5" r="2.5" fill="#22d3ee" filter="url(#${p}glow)"/>
      </g>
    `;
  } else {
    // Alpine Trail default
    farPeaks = `
      <polygon points="-40,168 50,82 145,168" fill="#334e70"/>
      <polygon points="50,82 88,168 145,168" fill="#1e324d"/>
      <polygon points="34,104 50,82 68,104 59,99 50,106 42,99" fill="#f8fafc"/>
      <polygon points="95,168 205,64 315,168" fill="#3b5a82"/>
      <polygon points="205,64 252,168 315,168" fill="#213856"/>
      <polygon points="183,91 205,64 227,91 215,85 205,94 194,85" fill="#ffffff"/>
      <polygon points="255,168 355,86 455,168" fill="#2c4768"/>
    `;
    midTerrain = `
      <path d="M-60 176 Q90 138 220 158 T460 136 L460 220 L-60 220 Z" fill="#1b4332"/>
      <g fill="#0f2d21">
        <polygon points="48,162 56,138 64,162"/><polygon points="74,158 83,132 92,158"/>
        <polygon points="154,160 162,135 170,160"/><polygon points="248,154 257,128 266,154"/>
      </g>
    `;
    foreground = `
      <path d="M-40 198 Q165 168 440 124 L440 222 L-40 222 Z" fill="url(#${p}trail)"/>
      <g transform="translate(338, 100)" filter="url(#${p}shadow)">
        <line x1="0" y1="30" x2="0" y2="2" stroke="#f8fafc" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M1 2 L24 9 L1 17 Z" fill="#e86f3a"/>
      </g>
    `;
  }

  return `
    <defs>
      <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${sky.top}"/>
        <stop offset="52%" stop-color="${sky.mid}"/>
        <stop offset="100%" stop-color="${sky.bot}"/>
      </linearGradient>
      <radialGradient id="${p}orb" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0.98"/>
        <stop offset="40%" stop-color="${sky.sun}" stop-opacity="0.88"/>
        <stop offset="100%" stop-color="${sky.sun}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${p}trail" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${b.ground}"/>
        <stop offset="100%" stop-color="#0d131c"/>
      </linearGradient>
      <linearGradient id="${p}jacket" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fb923c"/>
        <stop offset="100%" stop-color="#c2410c"/>
      </linearGradient>
      <filter id="${p}shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#020617" flood-opacity="0.52"/>
      </filter>
      <filter id="${p}glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <rect x="-40" y="0" width="480" height="220" fill="url(#${p}sky)"/>

    <!-- Layer 1: Celestial Orb, Stars & Clouds -->
    <g class="parallax-l1">
      <g opacity="${starOpacity.toFixed(2)}" fill="#ffffff">
        <circle cx="48" cy="36" r="1.4"/><circle cx="112" cy="24" r="1.8"/><circle cx="176" cy="44" r="1.2"/>
        <circle cx="245" cy="28" r="1.6"/><circle cx="305" cy="40" r="1.3"/><circle cx="362" cy="26" r="1.7"/>
      </g>
      <circle cx="${orbX.toFixed(1)}" cy="${orbY.toFixed(1)}" r="34" fill="url(#${p}orb)"/>
      <circle cx="${orbX.toFixed(1)}" cy="${orbY.toFixed(1)}" r="${isNight ? '13' : '15'}" fill="${sky.sun}"/>
      ${!isNight ? `
        <g fill="#ffffff" opacity="0.22">
          <ellipse cx="95" cy="64" rx="28" ry="8"/><ellipse cx="112" cy="60" rx="18" ry="7"/>
          <ellipse cx="295" cy="54" rx="34" ry="9"/><ellipse cx="315" cy="51" rx="20" ry="7"/>
        </g>
      ` : ''}
    </g>

    <!-- Layer 2: Distant Faceted Mountains -->
    <g class="parallax-l2">${farPeaks}</g>

    <!-- Layer 3: Midground Forest / Dunes / Landmarks -->
    <g class="parallax-l3">${midTerrain}</g>

    <!-- Layer 4: Foreground Trail, Goal Landmark & Animated Shaded Hiker -->
    <g class="parallax-l4">
      ${foreground}
      <g transform="translate(${hikerX.toFixed(1)}, ${hikerY.toFixed(1)})" filter="url(#${p}shadow)">
        <ellipse cx="0" cy="14" rx="10" ry="3.2" fill="#020617" opacity="0.45"/>
        <g class="hiker-bob">
          <line x1="-1.5" y1="1" x2="-4.5" y2="12" stroke="#1e293b" stroke-width="3" stroke-linecap="round" class="hiker-leg-a"/>
          <line x1="2.5" y1="1" x2="5.5" y2="12" stroke="#334155" stroke-width="3" stroke-linecap="round" class="hiker-leg-b"/>
          <rect x="-8.5" y="-13" width="7" height="12" rx="3" fill="#0ea5e9"/>
          <rect x="-9" y="-15" width="7" height="3.2" rx="1.5" fill="#fde047"/>
          <rect x="-3.5" y="-14" width="9" height="16" rx="4" fill="url(#${p}jacket)"/>
          <circle cx="1.5" cy="-19" r="5" fill="#fef3c7"/>
          <path d="M-3.5 -20 A5 5 0 0 1 6.5 -20 Z" fill="#ef4444"/>
          <line x1="5" y1="-8" x2="11" y2="12" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round"/>
        </g>
      </g>
    </g>
  `;
}

/* ==========================================================================
   3. STUDY COMPANION (Cozy Illuminated Study Room + Breathing & Blinking Pet)
   ========================================================================== */

export function renderCompanionSceneSvg(creatureId = 'fox', activity = 'reading', accessories = []) {
  const p = 'cmp-';

  let petColors = {
    bodyA: '#fb923c',
    bodyB: '#ea580c',
    bodyC: '#9a3412',
    belly: '#fff7ed',
    innerEar: '#7c2d12',
    cheeks: '#fda4af',
  };
  if (creatureId === 'cat') {
    petColors = {
      bodyA: '#cbd5e1',
      bodyB: '#64748b',
      bodyC: '#334155',
      belly: '#f8fafc',
      innerEar: '#fda4af',
      cheeks: '#f9a8d4',
    };
  } else if (creatureId === 'spirit') {
    petColors = {
      bodyA: '#f8fafc',
      bodyB: '#cbd5e1',
      bodyC: '#64748b',
      belly: '#ffffff',
      innerEar: '#38bdf8',
      cheeks: '#7dd3fc',
    };
  }

  let bodySvg = '';
  if (creatureId === 'cat') {
    bodySvg = `
      <g class="tail-sway" style="transform-origin: 170px 158px;">
        <path d="M168 158 C205 162, 224 142, 214 116" stroke="url(#${p}fur)" stroke-width="11" fill="none" stroke-linecap="round"/>
      </g>
      <g class="companion-breathe" style="transform-origin: 200px 168px;">
        <ellipse cx="200" cy="148" rx="34" ry="26" fill="url(#${p}fur)"/>
        <ellipse cx="200" cy="152" rx="18" ry="18" fill="${petColors.belly}" opacity="0.88"/>
        <g class="ear-twitch" style="transform-origin: 174px 96px;">
          <polygon points="164,104 172,68 192,92" fill="url(#${p}fur)"/>
          <polygon points="170,99 174,77 186,93" fill="${petColors.innerEar}"/>
        </g>
        <g class="ear-twitch" style="transform-origin: 226px 96px;">
          <polygon points="236,104 228,68 208,92" fill="url(#${p}fur)"/>
          <polygon points="230,99 226,77 214,93" fill="${petColors.innerEar}"/>
        </g>
        <ellipse cx="200" cy="108" rx="33" ry="28" fill="url(#${p}fur)"/>
        <ellipse cx="200" cy="116" rx="22" ry="15" fill="${petColors.belly}" opacity="0.8"/>
      </g>
    `;
  } else if (creatureId === 'spirit') {
    bodySvg = `
      <g class="companion-breathe" style="transform-origin: 200px 168px;">
        <path d="M166 168 C166 112, 178 80, 200 80 C222 80, 234 112, 234 168 Z" fill="url(#${p}fur)"/>
        <circle cx="200" cy="108" r="32" fill="url(#${p}fur)"/>
        <circle cx="200" cy="64" r="7" fill="#38bdf8" filter="url(#${p}glow)"/>
        <circle cx="200" cy="64" r="3.5" fill="#e0f2fe"/>
      </g>
    `;
  } else {
    // Detailed Fox
    bodySvg = `
      <g class="tail-sway" style="transform-origin: 168px 158px;">
        <path d="M168 158 C134 160, 122 132, 138 112 C148 100, 166 122, 168 158 Z" fill="url(#${p}fur)"/>
        <path d="M138 112 C132 120, 134 128, 143 130 C148 124, 146 114, 138 112 Z" fill="#fff7ed"/>
      </g>
      <g class="companion-breathe" style="transform-origin: 200px 168px;">
        <ellipse cx="200" cy="149" rx="35" ry="26" fill="url(#${p}fur)"/>
        <path d="M180 140 Q200 172 220 140 Q200 130 180 140 Z" fill="#fff7ed"/>
        <g class="ear-twitch" style="transform-origin: 174px 92px;">
          <polygon points="163,102 169,62 192,90" fill="url(#${p}fur)"/>
          <polygon points="169,96 172,72 186,90" fill="${petColors.innerEar}"/>
        </g>
        <g class="ear-twitch" style="transform-origin: 226px 92px;">
          <polygon points="237,102 231,62 208,90" fill="url(#${p}fur)"/>
          <polygon points="231,96 228,72 214,90" fill="${petColors.innerEar}"/>
        </g>
        <ellipse cx="200" cy="108" rx="34" ry="27" fill="url(#${p}fur)"/>
        <path d="M168 111 C180 129, 220 129, 232 111 C224 126, 176 126, 168 111 Z" fill="#fff7ed"/>
      </g>
    `;
  }

  const faceSvg = `
    <g class="companion-breathe" style="transform-origin: 200px 168px;">
      <ellipse cx="177" cy="113" rx="5.5" ry="3" fill="${petColors.cheeks}" opacity="0.55"/>
      <ellipse cx="223" cy="113" rx="5.5" ry="3" fill="${petColors.cheeks}" opacity="0.55"/>
      <g class="eye-blink" style="transform-origin: 200px 104px;">
        <circle cx="185" cy="104" r="4.6" fill="#0f172a"/>
        <circle cx="215" cy="104" r="4.6" fill="#0f172a"/>
        <circle cx="186.5" cy="102.5" r="1.7" fill="#ffffff"/>
        <circle cx="216.5" cy="102.5" r="1.7" fill="#ffffff"/>
        <circle cx="183.6" cy="105.5" r="0.8" fill="#ffffff" opacity="0.7"/>
        <circle cx="213.6" cy="105.5" r="0.8" fill="#ffffff" opacity="0.7"/>
      </g>
      <ellipse cx="200" cy="112" rx="4.2" ry="2.8" fill="#18181b"/>
      <path d="M196 117 Q200 121 204 117" stroke="#18181b" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    </g>
  `;

  // Unlocked accessories sculpted with volume & gradients inside <g data-accessory="...">
  const accLayer = [
    accessories.includes('hat')
      ? `<g data-accessory="hat" class="companion-breathe" style="transform-origin: 200px 168px;">
          <ellipse cx="200" cy="84" rx="36" ry="7" fill="#312e81"/>
          <path d="M175 83 L200 44 L225 83 Z" fill="url(#${p}hat)"/>
          <path d="M180 76 L220 76 L222 82 L178 82 Z" fill="#f59e0b"/>
        </g>`
      : '',
    accessories.includes('headphones')
      ? `<g data-accessory="headphones" class="companion-breathe" style="transform-origin: 200px 168px;">
          <path d="M164 106 A36 36 0 0 1 236 106" stroke="#1e293b" stroke-width="5.5" fill="none"/>
          <path d="M168 103 A32 32 0 0 1 232 103" stroke="#64748b" stroke-width="1.5" fill="none"/>
          <rect x="157" y="96" width="10" height="20" rx="5" fill="#0284c7"/>
          <rect x="160" y="99" width="4" height="14" rx="2" fill="#7dd3fc"/>
          <rect x="233" y="96" width="10" height="20" rx="5" fill="#0284c7"/>
          <rect x="236" y="99" width="4" height="14" rx="2" fill="#7dd3fc"/>
        </g>`
      : '',
    accessories.includes('glasses')
      ? `<g data-accessory="glasses" class="companion-breathe" style="transform-origin: 200px 168px;">
          <circle cx="185" cy="104" r="9.2" stroke="#fbbf24" stroke-width="2.2" fill="rgba(255,255,255,0.18)"/>
          <circle cx="215" cy="104" r="9.2" stroke="#fbbf24" stroke-width="2.2" fill="rgba(255,255,255,0.18)"/>
          <line x1="194" y1="104" x2="206" y2="104" stroke="#fbbf24" stroke-width="2.2"/>
          <line x1="180" y1="99" x2="184" y2="97" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
          <line x1="210" y1="99" x2="214" y2="97" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
        </g>`
      : '',
    accessories.includes('scarf')
      ? `<g data-accessory="scarf" class="companion-breathe" style="transform-origin: 200px 168px;">
          <path d="M169 127 Q200 138 231 127 Q234 137 228 142 Q200 150 172 142 Q166 137 169 127 Z" fill="url(#${p}scarf)"/>
          <path d="M210 137 L224 158 L211 160 L201 139 Z" fill="#be185d"/>
        </g>`
      : '',
    accessories.includes('mug')
      ? `<g data-accessory="mug" transform="translate(274, 146)">
          <rect x="0" y="0" width="22" height="22" rx="4" fill="#f8fafc"/>
          <rect x="3" y="2" width="5" height="17" rx="2" fill="#e2e8f0" opacity="0.6"/>
          <path d="M22 5 h4 a4 4 0 0 1 0 10 h-4" stroke="#f8fafc" stroke-width="2.8" fill="none"/>
          <path class="steam-wisp" d="M7 -3 C4 -10 10 -15 7 -22 M14 -3 C11 -10 17 -15 14 -22" stroke="#fef3c7" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        </g>`
      : '',
  ].join('');

  // Cozy desk props per activity
  let propSvg = '';
  if (activity === 'reading') {
    propSvg = `
      <g transform="translate(200, 162)">
        <path d="M-38 8 L-2 10 L0 0 L-36 -3 Z" fill="#fef3c7"/>
        <path d="M38 8 L2 10 L0 0 L36 -3 Z" fill="#fffbeb"/>
        <path d="M-38 8 L0 10 L38 8" stroke="#78350f" stroke-width="3" fill="none" stroke-linecap="round"/>
        <line x1="-26" y1="2" x2="-8" y2="3" stroke="#94a3b8" stroke-width="1.3"/>
        <line x1="8" y1="3" x2="26" y2="2" stroke="#94a3b8" stroke-width="1.3"/>
      </g>
    `;
  } else if (activity === 'writing') {
    propSvg = `
      <g transform="translate(200, 160)">
        <rect x="-32" y="-2" width="60" height="14" rx="3" fill="#fef3c7" stroke="#92400e" stroke-width="2"/>
        <line x1="-22" y1="3" x2="18" y2="3" stroke="#cbd5e1" stroke-width="1.4"/>
        <path d="M22 5 L38 -14" stroke="#f59e0b" stroke-width="3.4" stroke-linecap="round"/>
        <polygon points="22,5 19,9 24,7" fill="#0f172a"/>
      </g>
    `;
  } else if (activity === 'knitting') {
    propSvg = `
      <g transform="translate(200, 158)">
        <circle cx="-18" cy="2" r="11" fill="#ec4899"/>
        <path d="M-26 -2 Q-18 6 -9 -2 M-25 5 Q-16 -2 -10 7" stroke="#fbcfe8" stroke-width="1.5" fill="none"/>
        <line x1="6" y1="10" x2="30" y2="-10" stroke="#e2e8f0" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="6" y1="-10" x2="30" y2="10" stroke="#cbd5e1" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    `;
  } else {
    // Cozy steaming tea service
    propSvg = `
      <g transform="translate(200, 154)">
        <ellipse cx="-22" cy="10" rx="14" ry="10" fill="#0f766e"/>
        <path d="M-36 10 Q-43 5 -39 2 M-28 0 L-16 0" stroke="#14b8a6" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <rect x="8" y="-1" width="18" height="16" rx="4" fill="#fffbeb"/>
        <path class="steam-wisp" d="M14 -4 C11 -11 17 -16 14 -23 M21 -4 C18 -11 24 -16 21 -23" stroke="#fef3c7" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      </g>
    `;
  }

  return `
    <defs>
      <linearGradient id="${p}wall" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#19162b"/>
        <stop offset="55%" stop-color="#28203c"/>
        <stop offset="100%" stop-color="#352538"/>
      </linearGradient>
      <radialGradient id="${p}lampHalo" cx="78%" cy="46%" r="65%">
        <stop offset="0%" stop-color="#fde047" stop-opacity="0.48"/>
        <stop offset="45%" stop-color="#f59e0b" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${p}lampShade" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#fbbf24"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="${p}desk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#7c4f33"/>
        <stop offset="18%" stop-color="#5a3622"/>
        <stop offset="100%" stop-color="#321d12"/>
      </linearGradient>
      <linearGradient id="${p}fur" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${petColors.bodyA}"/>
        <stop offset="55%" stop-color="${petColors.bodyB}"/>
        <stop offset="100%" stop-color="${petColors.bodyC}"/>
      </linearGradient>
      <linearGradient id="${p}scarf" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#ec4899"/>
        <stop offset="50%" stop-color="#f472b6"/>
        <stop offset="100%" stop-color="#be185d"/>
      </linearGradient>
      <linearGradient id="${p}hat" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#818cf8"/>
        <stop offset="100%" stop-color="#3730a3"/>
      </linearGradient>
      <filter id="${p}shadow" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#05030a" flood-opacity="0.5"/>
      </filter>
      <filter id="${p}glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <!-- Study Wall & Night Window -->
    <rect x="-40" y="0" width="480" height="220" fill="url(#${p}wall)"/>
    <g transform="translate(32, 24)">
      <rect x="0" y="0" width="76" height="86" rx="7" fill="#0f172a" stroke="#475569" stroke-width="3.5"/>
      <circle cx="20" cy="22" r="1.4" fill="#fff"/>
      <circle cx="56" cy="18" r="1.2" fill="#fff"/>
      <circle cx="48" cy="46" r="1.5" fill="#fde68a"/>
      <path d="M52 22 A10 10 0 1 0 60 36 A8 8 0 1 1 52 22 Z" fill="#fef08a"/>
      <line x1="38" y1="0" x2="38" y2="86" stroke="#475569" stroke-width="2.5"/>
      <line x1="0" y1="43" x2="76" y2="43" stroke="#475569" stroke-width="2.5"/>
    </g>

    <!-- Warm Lamp Light Cone -->
    <polygon points="326,74 366,74 398,195 162,195" fill="url(#${p}lampHalo)"/>
    <circle cx="312" cy="112" r="95" fill="url(#${p}lampHalo)"/>

    <!-- Wooden Desk Surface -->
    <rect x="-40" y="168" width="480" height="56" fill="url(#${p}desk)"/>
    <line x1="-40" y1="168.5" x2="440" y2="168.5" stroke="#b07b58" stroke-opacity="0.45" stroke-width="1.6"/>

    <!-- Colorful Book Stack (Left) -->
    <g transform="translate(46, 134)" filter="url(#${p}shadow)">
      <rect x="0" y="24" width="64" height="11" rx="2.5" fill="#2563eb"/>
      <rect x="6" y="13" width="54" height="11" rx="2.5" fill="#059669"/>
      <rect x="2" y="2" width="58" height="11" rx="2.5" fill="#d97706"/>
      <line x1="12" y1="7" x2="48" y2="7" stroke="#fef3c7" stroke-opacity="0.55" stroke-width="1.4"/>
      <path d="M18 13 L18 22 L21 19 L24 22 L24 13 Z" fill="#f43f5e"/>
    </g>

    <!-- Brass Desk Lamp (Right) -->
    <g transform="translate(334, 62)" filter="url(#${p}shadow)">
      <ellipse cx="14" cy="108" rx="20" ry="4.5" fill="#78350f"/>
      <path d="M14 108 L22 50 L-2 16" stroke="#d97706" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-20 26 L6 8 L14 18 L-10 38 Z" fill="url(#${p}lampShade)"/>
      <circle cx="-8" cy="30" r="6" fill="#fef08a" filter="url(#${p}glow)"/>
    </g>

    <!-- Companion Character + Desk Activity + Accessories -->
    <ellipse cx="200" cy="172" rx="52" ry="8" fill="#120905" opacity="0.55"/>
    <g filter="url(#${p}shadow)">
      ${bodySvg}
      ${faceSvg}
      ${accLayer}
      ${propSvg}
    </g>
  `;
}

/* ==========================================================================
   4. RPG ADVENTURE (Dramatic Arena + Armored Hero + Volumetric Bosses + VFX)
   ========================================================================== */

export function renderRpgBossSceneSvg(bossId = 'scroll_dragon', bossHpPct = 100, completed = false) {
  const b = RPG_BOSSES.find((item) => item.id === bossId) || RPG_BOSSES[0];
  const p = 'rpg-';

  const heroSvg = `
    <g transform="translate(88, 134)" filter="url(#${p}shadow)">
      <ellipse cx="4" cy="40" rx="28" ry="6" fill="#020617" opacity="0.6"/>
      <!-- Animated Hero Cloak -->
      <path class="cape-wave" style="transform-origin: -4px -8px;" d="M-6 -12 C-24 2, -28 24, -18 36 L6 34 L2 -10 Z" fill="url(#${p}cape)"/>
      <!-- Greaves & Boots -->
      <rect x="-7" y="16" width="8" height="22" rx="3" fill="#334155"/>
      <rect x="6" y="16" width="8" height="22" rx="3" fill="#475569"/>
      <!-- Chest Armor & Pauldrons -->
      <rect x="-10" y="-12" width="26" height="30" rx="6" fill="url(#${p}heroArmor)"/>
      <path d="M-13 -12 Q-2 -20 19 -12 L16 0 L-10 0 Z" fill="#94a3b8"/>
      <!-- Knight Helm + Glowing Visor -->
      <circle cx="3" cy="-25" r="13" fill="url(#${p}steel)"/>
      <rect x="-2" y="-27" width="14" height="5" rx="2.5" fill="#0f172a"/>
      <rect x="1" y="-25.8" width="10" height="2.4" rx="1" fill="#38bdf8" filter="url(#${p}glow)"/>
      <path d="M0 -38 Q6 -46 14 -38" stroke="#f97316" stroke-width="4" fill="none" stroke-linecap="round"/>
      <!-- Glowing Arcane Blade -->
      <path d="M18 4 L48 -28 L52 -24 L22 8 Z" fill="url(#${p}blade)" filter="url(#${p}glow)"/>
      <line x1="16" y1="6" x2="24" y2="2" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>
      <!-- Shield -->
      <path d="M-18 -6 L-2 -6 L-2 14 Q-10 22 -18 14 Z" fill="url(#${p}shield)" stroke="#fde047" stroke-width="1.6"/>
    </g>
  `;

  let opponentSvg = '';
  if (completed) {
    opponentSvg = `
      <g transform="translate(292, 134)" filter="url(#${p}shadow)">
        <polygon points="-24,22 24,22 52,-75 -52,-75" fill="#fde047" opacity="0.22" filter="url(#${p}glow)"/>
        <rect x="-32" y="0" width="64" height="36" rx="6" fill="url(#${p}chestWood)" stroke="#f59e0b" stroke-width="2.5"/>
        <path d="M-34 2 C-34 -16, 34 -16, 34 2 Z" fill="url(#${p}chestLid)" stroke="#fbbf24" stroke-width="2.5"/>
        <rect x="-6" y="-2" width="12" height="14" rx="2" fill="#fde047"/>
        <circle cx="0" cy="5" r="2.5" fill="#78350f"/>
      </g>
    `;
  } else if (bossId === 'procrastination_golem') {
    opponentSvg = `
      <g transform="translate(294, 120)" filter="url(#${p}shadow)">
        <ellipse cx="0" cy="56" rx="44" ry="8" fill="#020617" opacity="0.58"/>
        <g class="boss-hover-group">
          <!-- Floating Shoulder Boulders -->
          <polygon points="-58,-10 -40,-34 -24,-12 -36,14" fill="url(#${p}stone)"/>
          <polygon points="58,-8 40,-34 24,-10 38,14" fill="url(#${p}stone)"/>
          <!-- Torso Monolith with Molten Rune Core -->
          <polygon points="-36,36 -42,-28 0,-46 42,-28 36,36" fill="url(#${p}stone)"/>
          <path d="M-18 -14 L-4 2 L14 -12 M-10 14 L8 22" stroke="#f59e0b" stroke-width="2.6" fill="none" filter="url(#${p}glow)"/>
          <polygon points="0,-16 12,0 0,16 -12,0" fill="#fb923c" filter="url(#${p}glow)"/>
          <!-- Glowing Eyes -->
          <polygon points="-18,-28 -6,-24 -16,-20" fill="#fef08a"/>
          <polygon points="18,-28 6,-24 16,-20" fill="#fef08a"/>
        </g>
      </g>
    `;
  } else if (bossId === 'notification_hydra') {
    opponentSvg = `
      <g transform="translate(294, 124)" filter="url(#${p}shadow)">
        <ellipse cx="0" cy="52" rx="42" ry="8" fill="#020617" opacity="0.58"/>
        <g class="boss-hover-group">
          <!-- Hydra Body -->
          <path d="M-32 46 C-34 10, -24 -6, 0 -6 C24 -6, 34 10, 32 46 Z" fill="url(#${p}hydra)"/>
          <!-- 3 Layered Serpent Necks & Glowing Heads -->
          <path d="M-16 6 C-28 -16, -34 -34, -26 -48" stroke="#7c3aed" stroke-width="11" fill="none" stroke-linecap="round"/>
          <path d="M0 2 C0 -22, 0 -42, 0 -58" stroke="#8b5cf6" stroke-width="12" fill="none" stroke-linecap="round"/>
          <path d="M16 6 C28 -16, 34 -34, 26 -48" stroke="#6d28d9" stroke-width="11" fill="none" stroke-linecap="round"/>
          <ellipse cx="-27" cy="-50" rx="13" ry="9" fill="url(#${p}hydra)"/>
          <ellipse cx="0" cy="-60" rx="15" ry="11" fill="url(#${p}hydra)"/>
          <ellipse cx="27" cy="-50" rx="13" ry="9" fill="url(#${p}hydra)"/>
          <g fill="#22d3ee" filter="url(#${p}glow)">
            <circle cx="-29" cy="-51" r="2.6"/><circle cx="0" cy="-62" r="3"/><circle cx="29" cy="-51" r="2.6"/>
          </g>
          <path d="M-34 -30 L-46 -22 L-38 -14 M36 -28 L48 -20 L40 -12" stroke="#e879f9" stroke-width="2" fill="none" filter="url(#${p}glow)"/>
        </g>
      </g>
    `;
  } else {
    // Scroll Dragon
    opponentSvg = `
      <g transform="translate(296, 122)" filter="url(#${p}shadow)">
        <ellipse cx="0" cy="54" rx="44" ry="8" fill="#020617" opacity="0.58"/>
        <g class="boss-hover-group">
          <!-- Layered Membrane Wings -->
          <g class="wing-flap" style="transform-origin: -10px -8px;">
            <path d="M-8 -10 L-58 -54 L-44 -16 L-54 6 L-12 6 Z" fill="#991b1b" stroke="#f87171" stroke-width="1.4"/>
          </g>
          <g class="wing-flap" style="transform-origin: 12px -8px;">
            <path d="M10 -10 L62 -52 L48 -14 L56 8 L12 6 Z" fill="#7f1d1d" stroke="#ef4444" stroke-width="1.4"/>
          </g>
          <!-- Dragon Torso & Armored Belly Plates -->
          <path d="M-24 44 C-28 6, -22 -24, 0 -30 C22 -24, 28 6, 24 44 Z" fill="url(#${p}dragon)"/>
          <path d="M-12 40 L12 40 L9 -10 L-9 -10 Z" fill="#fbbf24" opacity="0.88"/>
          <line x1="-10" y1="6" x2="10" y2="6" stroke="#92400e" stroke-width="1.8"/>
          <line x1="-11" y1="18" x2="11" y2="18" stroke="#92400e" stroke-width="1.8"/>
          <line x1="-11" y1="30" x2="11" y2="30" stroke="#92400e" stroke-width="1.8"/>
          <!-- Horns & Snout -->
          <polygon points="-10,-28 -22,-54 -2,-34" fill="#fca5a5"/>
          <polygon points="10,-28 22,-54 2,-34" fill="#fca5a5"/>
          <polygon points="-20,-22 0,-38 20,-22 14,-2 -14,-2" fill="url(#${p}dragon)"/>
          <polygon points="-10,-19 -4,-15 -10,-12" fill="#fef08a" filter="url(#${p}glow)"/>
          <polygon points="10,-19 4,-15 10,-12" fill="#fef08a" filter="url(#${p}glow)"/>
        </g>
      </g>
    `;
  }

  return `
    <defs>
      <linearGradient id="${p}arenaSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#0b091a"/>
        <stop offset="55%" stop-color="#1e1333"/>
        <stop offset="100%" stop-color="#3b1629"/>
      </linearGradient>
      <radialGradient id="${p}arenaAura" cx="50%" cy="62%" r="55%">
        <stop offset="0%" stop-color="${b.color}" stop-opacity="0.34"/>
        <stop offset="65%" stop-color="#38bdf8" stop-opacity="0.1"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${p}floor" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#2c243b"/>
        <stop offset="100%" stop-color="#0f0b18"/>
      </linearGradient>
      <linearGradient id="${p}heroArmor" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#1d4ed8"/>
      </linearGradient>
      <linearGradient id="${p}steel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f1f5f9"/>
        <stop offset="100%" stop-color="#64748b"/>
      </linearGradient>
      <linearGradient id="${p}cape" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ef4444"/>
        <stop offset="100%" stop-color="#7f1d1d"/>
      </linearGradient>
      <linearGradient id="${p}blade" x1="0" y1="1" x2="1" y2="0">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#e0f2fe"/>
      </linearGradient>
      <linearGradient id="${p}shield" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#92400e"/>
      </linearGradient>
      <linearGradient id="${p}dragon" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ef4444"/>
        <stop offset="55%" stop-color="#b91c1c"/>
        <stop offset="100%" stop-color="#450a0a"/>
      </linearGradient>
      <linearGradient id="${p}stone" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#78716c"/>
        <stop offset="55%" stop-color="#44403c"/>
        <stop offset="100%" stop-color="#1c1917"/>
      </linearGradient>
      <linearGradient id="${p}hydra" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#a78bfa"/>
        <stop offset="55%" stop-color="#7c3aed"/>
        <stop offset="100%" stop-color="#3b0764"/>
      </linearGradient>
      <linearGradient id="${p}chestWood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#b45309"/>
        <stop offset="100%" stop-color="#451a03"/>
      </linearGradient>
      <linearGradient id="${p}chestLid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#92400e"/>
      </linearGradient>
      <filter id="${p}shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="6" stdDeviation="4" flood-color="#020108" flood-opacity="0.65"/>
      </filter>
      <filter id="${p}glow" x="-40%" y="-40%" width="180%" height="180%">
        <feGaussianBlur stdDeviation="4" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <!-- Arena Sky, Spires & Glow -->
    <rect x="-40" y="0" width="480" height="220" fill="url(#${p}arenaSky)"/>
    <circle cx="200" cy="128" r="150" fill="url(#${p}arenaAura)"/>
    <polygon points="10,174 36,68 62,174" fill="#171128"/>
    <polygon points="332,174 364,58 394,174" fill="#171128"/>

    <!-- Rocky Floor & Arcane Rune Circle -->
    <path d="M-40 168 L440 164 L440 222 L-40 222 Z" fill="url(#${p}floor)"/>
    <line x1="-40" y1="168" x2="440" y2="164" stroke="#64748b" stroke-opacity="0.35" stroke-width="1.5"/>
    <ellipse cx="200" cy="186" rx="140" ry="18" fill="none" stroke="#38bdf8" stroke-opacity="0.28" stroke-width="1.8" stroke-dasharray="10 6"/>

    ${heroSvg}
    <g opacity="${bossHpPct <= 0 ? '0.45' : '1'}">${opponentSvg}</g>

    <!-- Minute-Strike Spark Burst (pulses brightly on .is-strike-flash) -->
    <g transform="translate(292, 118)">
      <g class="rpg-strike-fx" style="transform-origin: 0px 0px;" filter="url(#${p}glow)">
        <line x1="-32" y1="-26" x2="32" y2="26" stroke="#fde047" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="28" y1="-28" x2="-28" y2="28" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="14" fill="#fef08a" opacity="0.85"/>
      </g>
    </g>
  `;
}
