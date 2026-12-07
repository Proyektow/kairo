export function createZenModeController({
  rootEl = document.documentElement,
  isTimerActive,
  isOverlayOpen,
  isEnabled,
  idleDelayMs = 3500,
} = {}) {
  let timerId = null;

  function isEditableFocused() {
    if (typeof document === 'undefined') return false;
    const tag = document.activeElement?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function setZen(active) {
    rootEl.setAttribute('data-zen', active ? 'active' : 'idle');
  }

  function clearScheduled() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function canActivateZen() {
    return isEnabled() && isTimerActive() && !isOverlayOpen() && !isEditableFocused();
  }

  function schedule() {
    clearScheduled();
    if (!canActivateZen()) {
      setZen(false);
      return;
    }
    timerId = setTimeout(() => {
      if (canActivateZen()) {
        setZen(true);
      }
    }, idleDelayMs);
  }

  function handleActivity() {
    setZen(false);
    schedule();
  }

  const events = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'focusin'];
  events.forEach((evt) => {
    window.addEventListener(evt, handleActivity, { passive: true });
  });

  function sync() {
    if (!canActivateZen()) {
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
