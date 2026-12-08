import { MAX_PRESETS } from '../core/presets.js';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createPresetsBar({
  t,
  getPrefs,
  getState,
  getPresets,
  onApplyPreset,
  onSaveCurrentAsPreset,
  onDeletePreset,
  onErrorToast,
}) {
  const barEl = document.getElementById('presets-bar');
  let creating = false;

  function render() {
    const state = getState();
    const shouldHide = state.status !== 'idle' || state.mode === 'clock';
    barEl.hidden = shouldHide;
    if (shouldHide) {
      creating = false;
      return;
    }

    const presets = getPresets();
    const prefs = getPrefs();
    const tagMap = new Map(prefs.tags.map((tg) => [tg.id, tg]));

    const chipsHtml = presets
      .map((p) => {
        const tag = tagMap.get(p.tagId);
        const dotColor = tag ? tag.color : 'var(--accent)';
        return `
          <div class="preset-pill-wrap">
            <button type="button" class="preset-apply-btn" data-apply-preset="${escapeHtml(p.id)}">
              <span class="tag-dot" style="width:7px;height:7px;background:${escapeHtml(dotColor)};"></span>
              <span>${escapeHtml(p.name)}</span>
            </button>
            <button type="button" class="preset-del-btn" data-del-preset="${escapeHtml(p.id)}" aria-label="${t('presets.delete')}" title="${t('presets.delete')}">✕</button>
          </div>
        `;
      })
      .join('');

    let saveControlHtml = '';
    if (creating) {
      saveControlHtml = `
        <form id="form-save-preset" style="display:inline-flex;align-items:center;gap:5px;">
          <input type="text" class="input-box" id="input-preset-name" maxlength="36" placeholder="${escapeHtml(t('presets.defaultName', { n: presets.length + 1 }))}" style="height:28px;width:150px;font-size:0.78rem;padding:0 9px;">
          <button type="submit" class="pill-btn is-active" id="btn-confirm-save-preset" style="height:28px;padding:0 10px;font-size:0.75rem;">${t('tags.save')}</button>
          <button type="button" class="pill-btn" id="btn-cancel-save-preset" style="height:28px;padding:0 8px;font-size:0.75rem;">✕</button>
        </form>
      `;
    } else if (presets.length < MAX_PRESETS) {
      saveControlHtml = `
        <button type="button" class="preset-save-chip" id="btn-open-save-preset">${t('presets.saveBtn')}</button>
      `;
    }

    barEl.innerHTML = `${chipsHtml}${saveControlHtml}`;

    barEl.querySelectorAll('[data-apply-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onApplyPreset(btn.getAttribute('data-apply-preset'));
      });
    });

    barEl.querySelectorAll('[data-del-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onDeletePreset(btn.getAttribute('data-del-preset'));
        render();
      });
    });

    const openBtn = document.getElementById('btn-open-save-preset');
    if (openBtn) {
      openBtn.addEventListener('click', () => {
        if (presets.length >= MAX_PRESETS) {
          onErrorToast(t('presets.limitReached'));
          return;
        }
        creating = true;
        render();
        document.getElementById('input-preset-name')?.focus();
      });
    }

    const form = document.getElementById('form-save-preset');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const rawName = document.getElementById('input-preset-name').value.trim();
        const name = rawName || t('presets.defaultName', { n: presets.length + 1 });
        creating = false;
        onSaveCurrentAsPreset(name);
        render();
      });
      document.getElementById('btn-cancel-save-preset').addEventListener('click', () => {
        creating = false;
        render();
      });
    }
  }

  return { render };
}
