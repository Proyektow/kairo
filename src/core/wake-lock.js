export function createWakeLockManager({ onStatusChange } = {}) {
  let enabled = false;
  let timerActive = false;
  let sentinel = null;

  function isSupported() {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator && typeof navigator.wakeLock?.request === 'function';
  }

  function isActive() {
    return Boolean(sentinel && !sentinel.released);
  }

  function notify() {
    if (typeof onStatusChange === 'function') {
      onStatusChange({
        supported: isSupported(),
        enabled,
        active: isActive(),
      });
    }
  }

  async function acquire() {
    if (!isSupported() || !enabled || !timerActive) return false;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
    if (isActive()) return true;

    try {
      const next = await navigator.wakeLock.request('screen');
      sentinel = next;
      next.addEventListener('release', () => {
        if (sentinel === next) sentinel = null;
        notify();
      });
      notify();
      return true;
    } catch {
      sentinel = null;
      notify();
      return false;
    }
  }

  async function release() {
    if (!sentinel) {
      notify();
      return;
    }
    const current = sentinel;
    sentinel = null;
    try {
      await current.release();
    } catch {
      // Ignore release errors when document is already inactive
    }
    notify();
  }

  async function sync(isRunningOrBreak) {
    timerActive = Boolean(isRunningOrBreak);
    if (enabled && timerActive) {
      return acquire();
    }
    await release();
    return false;
  }

  async function setEnabled(nextEnabled, currentTimerActive = timerActive) {
    enabled = Boolean(nextEnabled);
    timerActive = Boolean(currentTimerActive);
    if (enabled && timerActive) {
      return acquire();
    }
    await release();
    return false;
  }

  function handleVisibilityChange() {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible' && enabled && timerActive) {
      acquire();
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  function destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    release();
  }

  return {
    isSupported,
    isActive,
    setEnabled,
    sync,
    destroy,
  };
}
