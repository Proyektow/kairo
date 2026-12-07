const RING_RADIUS = 134;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function createClockRenderer({ onFlipTick } = {}) {
  const flipRoot = document.getElementById('clock-flip');
  const minimalRoot = document.getElementById('clock-minimal');
  const ringRoot = document.getElementById('clock-ring');

  const dateBannerEl = document.getElementById('clock-date-banner');
  const flipSideBadge = document.getElementById('flip-side-badge');
  const minimalSideBadge = document.getElementById('minimal-side-badge');

  const flipUnits = {
    hours: createFlipUnitController(document.getElementById('flip-unit-hours')),
    minutes: createFlipUnitController(document.getElementById('flip-unit-minutes')),
    seconds: createFlipUnitController(document.getElementById('flip-unit-seconds')),
  };

  const minimalHours = document.getElementById('minimal-hours');
  const minimalMinutes = document.getElementById('minimal-minutes');
  const minimalSeconds = document.getElementById('minimal-seconds');

  const ringProgress = document.getElementById('ring-progress-circle');
  const ringTimeText = document.getElementById('ring-time-text');
  const ringSubText = document.getElementById('ring-sub-text');
  const ticksGroup = document.getElementById('ring-ticks-group');

  let flipSoundTimer = null;

  buildRingTicks(ticksGroup);
  ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
  ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);

  function createFlipUnitController(unitEl) {
    const staticTop = unitEl.querySelector('[data-role="static-top"]');
    const staticBottom = unitEl.querySelector('[data-role="static-bottom"]');
    const flapTop = unitEl.querySelector('[data-role="flap-top"]');
    const flapBottom = unitEl.querySelector('[data-role="flap-bottom"]');
    const bottomLeafEl = unitEl.querySelector('.flip-flap--bottom');

    let currentValue = staticTop.textContent;
    let cleanupTimer = null;

    function commitFinish() {
      if (cleanupTimer) {
        clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      staticBottom.textContent = currentValue;
      unitEl.classList.remove('is-flipping');
    }

    if (bottomLeafEl) {
      bottomLeafEl.addEventListener('animationend', (e) => {
        if (e.animationName === 'flipBottomLand') {
          commitFinish();
        }
      });
    }

    function snap(val) {
      if (cleanupTimer) {
        clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }
      unitEl.classList.remove('is-flipping');
      currentValue = val;
      staticTop.textContent = val;
      staticBottom.textContent = val;
      flapTop.textContent = val;
      flapBottom.textContent = val;
    }

    function set(val, animate) {
      if (val === currentValue) return false;
      if (!animate) {
        snap(val);
        return false;
      }

      const prev = currentValue;
      currentValue = val;

      if (cleanupTimer) {
        clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }

      unitEl.classList.remove('is-flipping');
      // Force reflow so back-to-back ticks re-trigger 3D leaf drop cleanly
      void unitEl.offsetWidth;

      staticTop.textContent = val;
      staticBottom.textContent = prev;
      flapTop.textContent = prev;
      flapBottom.textContent = val;
      unitEl.classList.add('is-flipping');

      // Fallback cleanup in case CSS animation is skipped (reduced-motion or background tab)
      cleanupTimer = setTimeout(commitFinish, 540);
      return true;
    }

    return { set, snap };
  }

  function buildRingTicks(group) {
    if (!group || group.childElementCount > 0) return;
    const ns = 'http://www.w3.org/2000/svg';
    const cx = 160;
    const cy = 160;
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const rInner = isMajor ? 144 : 148;
      const rOuter = 154;
      const line = document.createElementNS(ns, 'line');
      line.setAttribute('x1', (cx + Math.cos(angle) * rInner).toFixed(1));
      line.setAttribute('y1', (cy + Math.sin(angle) * rInner).toFixed(1));
      line.setAttribute('x2', (cx + Math.cos(angle) * rOuter).toFixed(1));
      line.setAttribute('y2', (cy + Math.sin(angle) * rOuter).toFixed(1));
      if (isMajor) line.classList.add('is-major');
      group.appendChild(line);
    }
  }

  function render(
    snapshot,
    {
      animateFlip = false,
      subLabel = '',
      hideSeconds = false,
      clockStyle = 'flip',
      minUnitLabel = 'min',
    } = {}
  ) {
    const { hours, minutes, seconds, showHours, clockText, clockTextNoSec } = snapshot.formatted;

    flipRoot.classList.toggle('has-hours', showHours);
    minimalRoot.classList.toggle('has-hours', showHours);
    ringRoot.classList.toggle('has-hours', showHours);

    let anyUnitFlipped = false;

    if (animateFlip) {
      if (showHours && flipUnits.hours.set(hours, true)) anyUnitFlipped = true;
      else if (!showHours) flipUnits.hours.snap(hours);

      if (flipUnits.minutes.set(minutes, true)) anyUnitFlipped = true;

      if (hideSeconds) {
        flipUnits.seconds.snap(seconds);
      } else if (flipUnits.seconds.set(seconds, true)) {
        anyUnitFlipped = true;
      }
    } else {
      flipUnits.hours.snap(hours);
      flipUnits.minutes.snap(minutes);
      flipUnits.seconds.snap(seconds);
    }

    if (anyUnitFlipped && clockStyle === 'flip' && typeof onFlipTick === 'function') {
      if (flipSoundTimer) clearTimeout(flipSoundTimer);
      flipSoundTimer = setTimeout(() => {
        flipSoundTimer = null;
        onFlipTick();
      }, 225);
    }

    minimalHours.textContent = hours;
    minimalMinutes.textContent = minutes;
    minimalSeconds.textContent = seconds;

    const sideBadgeText = snapshot.ampm
      ? snapshot.ampm
      : (hideSeconds && !showHours ? minUnitLabel : '');

    flipSideBadge.hidden = !sideBadgeText;
    flipSideBadge.textContent = sideBadgeText;
    minimalSideBadge.hidden = !sideBadgeText;
    minimalSideBadge.textContent = sideBadgeText;

    if (snapshot.dateText) {
      dateBannerEl.hidden = false;
      dateBannerEl.textContent = snapshot.dateText;
    } else {
      dateBannerEl.hidden = true;
    }

    const ringDisplay = hideSeconds
      ? (showHours ? `${clockTextNoSec}` : `${minutes} ${minUnitLabel}`)
      : clockText;
    ringTimeText.textContent = ringDisplay;
    if (subLabel) {
      ringSubText.textContent = snapshot.ampm ? `${subLabel} · ${snapshot.ampm}` : subLabel;
    }

    const clampedProgress = Math.max(0, Math.min(1, snapshot.progress || 0));
    const offset = RING_CIRCUMFERENCE * (1 - clampedProgress);
    ringProgress.style.strokeDashoffset = String(offset);
  }

  return { render };
}
