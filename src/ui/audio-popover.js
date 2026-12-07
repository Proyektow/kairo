export function createAudioPopover({
  t,
  getPrefs,
  onSelectTrack,
  onVolumeChange,
  onToggleMute,
  onToggleChime,
  onToggleFlipSound,
  onTestFlip,
  onTestChime,
  onPopoverToggle,
}) {
  const triggerBtn = document.getElementById('btn-audio-popover');
  const quickMuteBtn = document.getElementById('btn-quick-mute');
  const iconUnmuted = document.getElementById('icon-mute-unmuted');
  const iconMuted = document.getElementById('icon-mute-muted');

  const popover = document.getElementById('popover-audio');
  const closeBtn = document.getElementById('btn-close-audio');
  const trackListEl = document.getElementById('audio-track-list');
  const volumeSlider = document.getElementById('slider-audio-volume');
  const volumeValEl = document.getElementById('audio-volume-val');
  const chimeSwitch = document.getElementById('switch-chime-enabled');
  const flipSoundSwitch = document.getElementById('switch-flip-sound');
  const popoverMuteBtn = document.getElementById('btn-popover-mute');
  const testFlipBtn = document.getElementById('btn-test-flip');
  const testChimeBtn = document.getElementById('btn-test-chime');

  function positionPopover() {
    const rect = triggerBtn.getBoundingClientRect();
    const width = Math.min(360, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.right - width));
    popover.style.left = `${left}px`;
    popover.style.top = `${rect.bottom + 10}px`;
    popover.style.bottom = 'auto';
  }

  function render() {
    const prefs = getPrefs();

    const tracks = [
      { id: 'none', nameKey: 'audio.none', desc: '' },
      { id: 'brown', nameKey: 'audio.brown', descKey: 'audio.brownDesc' },
      { id: 'rain', nameKey: 'audio.rain', descKey: 'audio.rainDesc' },
    ];

    trackListEl.innerHTML = tracks
      .map(
        (tr) => `
      <button type="button" class="audio-track-btn ${prefs.audioTrack === tr.id ? 'is-selected' : ''}" id="btn-audio-track-${tr.id}" data-audio-track="${tr.id}">
        <div>
          <div class="audio-track-name">${t(tr.nameKey)}</div>
          ${tr.descKey ? `<div class="audio-track-desc">${t(tr.descKey)}</div>` : ''}
        </div>
        <span>${prefs.audioTrack === tr.id ? '●' : ''}</span>
      </button>
    `
      )
      .join('');

    trackListEl.querySelectorAll('[data-audio-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onSelectTrack(btn.getAttribute('data-audio-track'));
        render();
      });
    });

    const pct = Math.round(prefs.audioVolume * 100);
    volumeSlider.value = String(pct);
    volumeValEl.textContent = `${pct}%`;

    chimeSwitch.setAttribute('aria-checked', String(prefs.chimeEnabled));
    flipSoundSwitch.setAttribute('aria-checked', String(prefs.flipSoundEnabled));
    popoverMuteBtn.textContent = prefs.audioMuted ? t('audio.unmute') : t('audio.mute');
    popoverMuteBtn.classList.toggle('is-active', prefs.audioMuted);

    syncQuickControls();
  }

  function syncQuickControls() {
    const prefs = getPrefs();
    const hasAudio = prefs.audioTrack !== 'none';
    triggerBtn.classList.toggle('is-active', (hasAudio || prefs.flipSoundEnabled) && !prefs.audioMuted);
    quickMuteBtn.hidden = !hasAudio && !prefs.flipSoundEnabled;
    quickMuteBtn.classList.toggle('is-active', prefs.audioMuted);
    quickMuteBtn.setAttribute('aria-pressed', String(prefs.audioMuted));
    iconUnmuted.hidden = prefs.audioMuted;
    iconMuted.hidden = !prefs.audioMuted;
  }

  function open() {
    render();
    popover.hidden = false;
    triggerBtn.setAttribute('aria-expanded', 'true');
    positionPopover();
    if (onPopoverToggle) onPopoverToggle(true);
  }

  function close() {
    if (popover.hidden) return;
    popover.hidden = true;
    triggerBtn.setAttribute('aria-expanded', 'false');
    if (onPopoverToggle) onPopoverToggle(false);
  }

  triggerBtn.addEventListener('click', () => {
    if (popover.hidden) open();
    else close();
  });
  closeBtn.addEventListener('click', close);

  quickMuteBtn.addEventListener('click', () => {
    onToggleMute();
    if (!popover.hidden) render();
    else syncQuickControls();
  });

  popoverMuteBtn.addEventListener('click', () => {
    onToggleMute();
    render();
  });

  volumeSlider.addEventListener('input', () => {
    const pct = Number(volumeSlider.value);
    volumeValEl.textContent = `${pct}%`;
    onVolumeChange(pct / 100);
  });

  chimeSwitch.addEventListener('click', () => {
    const next = chimeSwitch.getAttribute('aria-checked') !== 'true';
    chimeSwitch.setAttribute('aria-checked', String(next));
    onToggleChime(next);
  });

  flipSoundSwitch.addEventListener('click', () => {
    const next = flipSoundSwitch.getAttribute('aria-checked') !== 'true';
    flipSoundSwitch.setAttribute('aria-checked', String(next));
    onToggleFlipSound(next);
    syncQuickControls();
  });

  testFlipBtn.addEventListener('click', onTestFlip);
  testChimeBtn.addEventListener('click', onTestChime);

  document.addEventListener('pointerdown', (e) => {
    if (!popover.hidden && !popover.contains(e.target) && !triggerBtn.contains(e.target)) {
      close();
    }
  });

  return {
    close,
    syncQuickControls,
    isOpen: () => !popover.hidden,
    refreshIfOpen: () => {
      if (!popover.hidden) render();
      else syncQuickControls();
    },
  };
}
