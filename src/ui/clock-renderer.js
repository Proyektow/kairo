const RING_RADIUS = 134;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function createClockRenderer() {
  const flipRoot = document.getElementById('clock-flip');
  const minimalRoot = document.getElementById('clock-minimal');
  const ringRoot = document.getElementById('clock-ring');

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

  buildRingTicks(ticksGroup);
  ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE} ${RING_CIRCUMFERENCE}`;
  ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE);

  function createFlipUnitController(unitEl) {
    const staticTop = unitEl.querySelector('[data-role="static-top"]');
    const staticBottom = unitEl.querySelector('[data-role="static-bottom"]');
    const flapTop = unitEl.querySelector('[data-role="flap-top"]');
    const flapBottom = unitEl.querySelector('[data-role="flap-bottom"]');
    let currentValue = staticTop.textContent;
    let cleanupTimer = null;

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
      if (val === currentValue) return;
      if (!animate) {
        snap(val);
        return;
      }

      const prev = currentValue;
      currentValue = val;

      if (cleanupTimer) {
        clearTimeout(cleanupTimer);
        cleanupTimer = null;
      }

      unitEl.classList.remove('is-flipping');
      // Force layout reflow to restart CSS keyframe animations cleanly if ticks arrive back-to-back
      void unitEl.offsetWidth;

      staticTop.textContent = val;
      staticBottom.textContent = prev;
      flapTop.textContent = prev;
      flapBottom.textContent = val;
      unitEl.classList.add('is-flipping');

      cleanupTimer = setTimeout(() => {
        staticBottom.textContent = val;
        unitEl.classList.remove('is-flipping');
        cleanupTimer = null;
      }, 480);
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

  function render(snapshot, { animateFlip = false, subLabel = '' } = {}) {
    const { hours, minutes, seconds, showHours, clockText } = snapshot.formatted;

    flipRoot.classList.toggle('has-hours', showHours);
    minimalRoot.classList.toggle('has-hours', showHours);
    ringRoot.classList.toggle('has-hours', showHours);

    if (animateFlip) {
      flipUnits.hours.set(hours, showHours);
      flipUnits.minutes.set(minutes, true);
      flipUnits.seconds.set(seconds, true);
    } else {
      flipUnits.hours.snap(hours);
      flipUnits.minutes.snap(minutes);
      flipUnits.seconds.snap(seconds);
    }

    minimalHours.textContent = hours;
    minimalMinutes.textContent = minutes;
    minimalSeconds.textContent = seconds;

    ringTimeText.textContent = clockText;
    if (subLabel) ringSubText.textContent = subLabel;

    const clampedProgress = Math.max(0, Math.min(1, snapshot.progress || 0));
    const offset = RING_CIRCUMFERENCE * (1 - clampedProgress);
    ringProgress.style.strokeDashoffset = String(offset);
  }

  return { render };
}
