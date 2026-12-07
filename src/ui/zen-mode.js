export function createZenModeController({
  rootEl = document.documentElement,
  isTimerActive,
  isOverlayOpen,
  isEnabled,
  idleDelayMs = 3500,
} = {}) {
  let timerId = null;

  function setZen(active) {
    rootEl.setAttribute('data-zen', active ? 'active' : 'idle');
  }

  function clearScheduled() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function schedule() {
    clearScheduled();
    if (!isEnabled() || !isTimerActive() || isOverlayOpen()) {
      setZen(false);
      return;
    }
    timerId = setTimeout(() => {
      if (isEnabled() && isTimerActive() && !isOverlayOpen()) {
        setZen(true);
      }
    }, idleDelayMs);
  }

  function handleActivity() {
    setZen(false);
    schedule();
  }

  const events = ['pointermove', 'pointerdown', 'keydown', 'touchstart'];
  events.forEach((evt) => {
    window.addEventListener(evt, handleActivity, { passive: true });
  });

  function sync() {
    if (!isEnabled() || !isTimerActive() || isOverlayOpen()) {
      setZen(false);
      clearScheduled();
    } else {
      schedule();
    }
  }

  function destroy() {
    clearScheduled();
    events.forEach((evt) => window.removeEventListener(evt, handleActivity));
  }

  return { sync, wake: handleActivity, destroy };
}
