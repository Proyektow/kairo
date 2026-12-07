export function createToast(el) {
  let timer = null;

  function show(message, durationMs = 2800) {
    if (!el || !message) return;
    el.textContent = message;
    el.classList.add('is-visible');
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, durationMs);
  }

  return { show };
}
