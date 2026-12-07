export function computeNextOledOffset(prev = { x: 0, y: 0 }, rng = Math.random) {
  const safePrevX = Number.isFinite(prev?.x) ? prev.x : 0;
  const safePrevY = Number.isFinite(prev?.y) ? prev.y : 0;

  let nextX = Math.floor(rng() * 13) - 6;
  let nextY = Math.floor(rng() * 13) - 6;
  nextX = Math.max(-6, Math.min(6, nextX));
  nextY = Math.max(-6, Math.min(6, nextY));

  if (nextX === safePrevX && nextY === safePrevY) {
    nextX = safePrevX === 6 ? safePrevX - 1 : safePrevX + 1;
  }
  return { x: nextX, y: nextY };
}

export function createOledShiftController({ targetEl, intervalMs = 60_000 } = {}) {
  let enabled = false;
  let timerId = null;
  let offset = { x: 0, y: 0 };

  function applyOffset(next) {
    offset = next;
    if (!targetEl) return;
    targetEl.style.setProperty('--oled-x', `${offset.x}px`);
    targetEl.style.setProperty('--oled-y', `${offset.y}px`);
  }

  function stepNow() {
    if (!enabled) return offset;
    const next = computeNextOledOffset(offset);
    applyOffset(next);
    return next;
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }

    if (!enabled) {
      applyOffset({ x: 0, y: 0 });
      return;
    }

    stepNow();
    timerId = setInterval(stepNow, intervalMs);
  }

  function destroy() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    applyOffset({ x: 0, y: 0 });
  }

  return {
    setEnabled,
    stepNow,
    getOffset: () => ({ ...offset }),
    destroy,
  };
}
