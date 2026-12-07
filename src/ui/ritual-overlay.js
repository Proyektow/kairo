export function createRitualOverlay({ t, onOverlayToggle }) {
  const overlayEl = document.getElementById('ritual-overlay');
  const secondsEl = document.getElementById('ritual-seconds');
  const cueEl = document.getElementById('ritual-cue');
  const phraseEl = document.getElementById('ritual-phrase');
  const skipBtn = document.getElementById('btn-skip-ritual');

  let rafId = null;
  let intervalId = null;
  let activeResolve = null;
  let startedAt = 0;
  let durationMs = 10_000;

  function isOpen() {
    return !overlayEl.hidden;
  }

  function cleanup(completed) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    overlayEl.hidden = true;
    if (onOverlayToggle) onOverlayToggle(false);
    const done = activeResolve;
    activeResolve = null;
    if (done) done(completed);
  }

  function updateFrame() {
    if (!isOpen()) return;
    const elapsed = Date.now() - startedAt;
    const remainingMs = Math.max(0, durationMs - elapsed);
    const sec = Math.ceil(remainingMs / 1000);
    secondsEl.textContent = String(sec);

    // 8-second breathing cadence: 0-3.5s inhale, 3.5-4.5s hold, 4.5-8s exhale
    const cyclePos = (elapsed % 8000) / 1000;
    if (cyclePos < 3.5) {
      cueEl.textContent = t('ritual.inhale');
    } else if (cyclePos < 4.5) {
      cueEl.textContent = t('ritual.hold');
    } else {
      cueEl.textContent = t('ritual.exhale');
    }

    if (remainingMs <= 0) {
      cleanup(true);
      return;
    }
    rafId = requestAnimationFrame(updateFrame);
  }

  skipBtn.addEventListener('click', () => cleanup(true));

  function run({ seconds = 10, customPhrase = '' } = {}) {
    if (isOpen()) cleanup(false);

    durationMs = Math.max(3, Math.min(60, Number(seconds) || 10)) * 1000;
    startedAt = Date.now();
    phraseEl.textContent = customPhrase.trim() || t('ritual.defaultPhrase');
    overlayEl.hidden = false;
    if (onOverlayToggle) onOverlayToggle(true);

    return new Promise((resolve) => {
      activeResolve = resolve;
      updateFrame();
      intervalId = setInterval(() => {
        if (isOpen() && Date.now() - startedAt >= durationMs) {
          cleanup(true);
        }
      }, 250);
    });
  }

  function cancel() {
    if (isOpen()) cleanup(false);
  }

  return { run, cancel, isOpen };
}
