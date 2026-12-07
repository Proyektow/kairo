import { resolveTagDisplayName } from '../core/storage.js';

const TAG_PALETTE = [
  '#e86f3a',
  '#2563eb',
  '#10b981',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#06b6d4',
  '#ef4444',
];

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createTagManager({
  t,
  getPrefs,
  onSelectTag,
  onCreateTag,
  onUpdateTag,
  onDeleteTag,
  onErrorToast,
  onModalToggle,
}) {
  const triggerBtn = document.getElementById('btn-tag-selector');
  const activeTagDot = document.getElementById('active-tag-dot');
  const activeTagName = document.getElementById('active-tag-name');

  const backdrop = document.getElementById('modal-tags');
  const closeBtn = document.getElementById('btn-close-tags');
  const listEl = document.getElementById('tag-list-container');
  const formEl = document.getElementById('form-new-tag');
  const newNameInput = document.getElementById('input-new-tag-name');
  const swatchesEl = document.getElementById('new-tag-swatches');

  let selectedNewColor = TAG_PALETTE[0];
  let editingTagId = null;

  function syncActivePill() {
    const prefs = getPrefs();
    const active = prefs.tags.find((tg) => tg.id === prefs.activeTagId) || prefs.tags[0];
    if (!active) return;
    activeTagDot.style.background = active.color;
    activeTagName.textContent = resolveTagDisplayName(active, t);
  }

  function renderNewSwatches() {
    swatchesEl.innerHTML = TAG_PALETTE.map(
      (hex) => `
      <button type="button" class="swatch-dot ${selectedNewColor === hex ? 'is-selected' : ''}" style="background:${hex};" data-new-color="${hex}" aria-label="${hex}"></button>
    `
    ).join('');

    swatchesEl.querySelectorAll('[data-new-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedNewColor = btn.getAttribute('data-new-color');
        renderNewSwatches();
      });
    });
  }

  function renderList() {
    const prefs = getPrefs();
    listEl.innerHTML = '';

    for (const tag of prefs.tags) {
      const row = document.createElement('div');
      row.className = `tag-row ${tag.id === prefs.activeTagId ? 'is-active' : ''}`;
      const displayName = resolveTagDisplayName(tag, t);

      if (editingTagId === tag.id) {
        let editColor = tag.color;
        row.innerHTML = `
          <div style="flex:1;display:flex;flex-direction:column;gap:8px;">
            <input type="text" class="input-box" id="edit-tag-name-${escapeHtml(tag.id)}" maxlength="32">
            <div class="color-swatches">
              ${TAG_PALETTE.map(
                (hex) => `<button type="button" class="swatch-dot ${editColor === hex ? 'is-selected' : ''}" style="background:${hex};" data-edit-color="${hex}" aria-label="${hex}"></button>`
              ).join('')}
            </div>
            <div style="display:flex;gap:8px;">
              <button type="button" class="pill-btn is-active" data-save-edit="${escapeHtml(tag.id)}">${t('tags.save')}</button>
              <button type="button" class="pill-btn" data-cancel-edit>${t('tags.cancel')}</button>
            </div>
          </div>
        `;
        const editInput = row.querySelector(`#edit-tag-name-${CSS.escape(tag.id)}`);
        editInput.value = displayName;

        row.querySelectorAll('[data-edit-color]').forEach((sw) => {
          sw.addEventListener('click', () => {
            editColor = sw.getAttribute('data-edit-color');
            row.querySelectorAll('[data-edit-color]').forEach((b) =>
              b.classList.toggle('is-selected', b === sw)
            );
          });
        });

        row.querySelector('[data-save-edit]').addEventListener('click', () => {
          const nextName = editInput.value.trim();
          if (!nextName) {
            onErrorToast(t('tags.emptyName'));
            return;
          }
          editingTagId = null;
          onUpdateTag(tag.id, { name: nextName, color: editColor });
          renderList();
          syncActivePill();
        });

        row.querySelector('[data-cancel-edit]').addEventListener('click', () => {
          editingTagId = null;
          renderList();
        });
      } else {
        row.innerHTML = `
          <button type="button" class="tag-pick-btn" data-pick-tag="${escapeHtml(tag.id)}">
            <span class="tag-dot" style="background:${escapeHtml(tag.color)};"></span>
            <span>${escapeHtml(displayName)}</span>
          </button>
          <button type="button" class="pill-btn" style="height:30px;padding:0 10px;font-size:0.78rem;" data-edit-tag="${escapeHtml(tag.id)}">${t('tags.edit')}</button>
          <button type="button" class="pill-btn btn-danger-soft" style="height:30px;padding:0 10px;font-size:0.78rem;" data-del-tag="${escapeHtml(tag.id)}">${t('tags.delete')}</button>
        `;

        row.querySelector('[data-pick-tag]').addEventListener('click', () => {
          onSelectTag(tag.id);
          syncActivePill();
          close();
        });

        row.querySelector('[data-edit-tag]').addEventListener('click', () => {
          editingTagId = tag.id;
          renderList();
        });

        row.querySelector('[data-del-tag]').addEventListener('click', () => {
          if (prefs.tags.length <= 1) {
            onErrorToast(t('tags.cannotDeleteLast'));
            return;
          }
          onDeleteTag(tag.id);
          renderList();
          syncActivePill();
        });
      }

      listEl.appendChild(row);
    }
  }

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = newNameInput.value.trim();
    if (!name) {
      onErrorToast(t('tags.emptyName'));
      return;
    }
    onCreateTag({ name, color: selectedNewColor });
    newNameInput.value = '';
    renderList();
    syncActivePill();
  });

  function open() {
    editingTagId = null;
    renderNewSwatches();
    renderList();
    backdrop.hidden = false;
    if (onModalToggle) onModalToggle(true);
  }

  function close() {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    editingTagId = null;
    if (onModalToggle) onModalToggle(false);
  }

  triggerBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  syncActivePill();

  return {
    open,
    close,
    syncActivePill,
    isOpen: () => !backdrop.hidden,
    refreshIfOpen: () => {
      syncActivePill();
      if (!backdrop.hidden) renderList();
    },
  };
}
