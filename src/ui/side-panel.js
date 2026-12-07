import { loadNotes, saveNotes, loadTasks, saveTasks, normalizeTasks } from '../core/storage.js';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createSidePanel({
  t,
  getPrefs,
  onTogglePin,
  onToast,
  onPanelToggle,
}) {
  const rootEl = document.documentElement;
  const triggerBtn = document.getElementById('btn-side-panel');
  const edgeTabBtn = document.getElementById('btn-side-tab');
  const badgeDot = document.getElementById('side-panel-badge');
  const panelEl = document.getElementById('side-panel');
  const backdropEl = document.getElementById('side-panel-backdrop');
  const pinBtn = document.getElementById('btn-panel-pin');
  const closeBtn = document.getElementById('btn-panel-close');

  const notesTextarea = document.getElementById('quick-notes-textarea');
  const notesSavedBadge = document.getElementById('notes-saved-badge');
  const copyBtn = document.getElementById('btn-notes-copy');
  const clearBtn = document.getElementById('btn-notes-clear');

  const taskForm = document.getElementById('form-new-task');
  const taskInput = document.getElementById('input-new-task');
  const tasksListEl = document.getElementById('tasks-list');
  const tasksCounterEl = document.getElementById('tasks-counter-badge');
  const tasksProgressFill = document.getElementById('tasks-progress-fill');

  const focusBannerEl = document.getElementById('current-focus-banner');
  const focusLabelEl = document.getElementById('current-focus-label');
  const focusCompleteBtn = document.getElementById('btn-complete-current-focus');

  let notes = loadNotes();
  let tasks = loadTasks();
  let isOpenFlag = false;

  notesTextarea.value = notes;

  function syncAttributes() {
    const pinned = Boolean(getPrefs().sidePanelPinned);
    rootEl.setAttribute('data-panel-open', String(isOpenFlag));
    rootEl.setAttribute('data-panel-pinned', String(pinned));

    panelEl.hidden = !isOpenFlag;
    backdropEl.hidden = !isOpenFlag;
    triggerBtn.classList.toggle('is-active', isOpenFlag);
    triggerBtn.setAttribute('aria-expanded', String(isOpenFlag));
    pinBtn.classList.toggle('is-active', pinned);
    pinBtn.setAttribute('aria-pressed', String(pinned));
    pinBtn.title = pinned ? t('panel.unpin') : t('panel.pin');
    pinBtn.setAttribute('aria-label', pinned ? t('panel.unpin') : t('panel.pin'));
  }

  function syncCurrentFocusBanner() {
    const focused = tasks.find((tk) => tk.isFocused && !tk.done);
    if (!focused) {
      focusBannerEl.hidden = true;
      return;
    }
    focusBannerEl.hidden = false;
    focusLabelEl.textContent = `${t('panel.currentFocusPrefix')}: ${focused.text}`;
  }

  function syncBadgeDot() {
    const hasContent = Boolean(notes.trim()) || tasks.some((tk) => !tk.done);
    badgeDot.hidden = !hasContent;
  }

  function renderTasks() {
    const total = tasks.length;
    const doneCount = tasks.filter((tk) => tk.done).length;
    tasksCounterEl.textContent = `${doneCount}/${total}`;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    tasksProgressFill.style.width = `${pct}%`;

    if (total === 0) {
      tasksListEl.innerHTML = `<p class="modal-subtitle" style="margin:4px 0 0;">${t('panel.tasksEmpty')}</p>`;
    } else {
      tasksListEl.innerHTML = tasks
        .map(
          (tk) => `
        <div class="task-item ${tk.done ? 'is-done' : ''} ${tk.isFocused ? 'is-focused' : ''}" data-task-id="${escapeHtml(tk.id)}">
          <input type="checkbox" class="task-checkbox" data-toggle-task="${escapeHtml(tk.id)}" ${tk.done ? 'checked' : ''} aria-label="${escapeHtml(tk.text)}">
          <span class="task-text" title="${escapeHtml(tk.text)}">${escapeHtml(tk.text)}</span>
          <button type="button" class="task-icon-btn ${tk.isFocused ? 'is-active' : ''}" data-focus-task="${escapeHtml(tk.id)}" title="${tk.isFocused ? t('panel.unfocusTask') : t('panel.focusTask')}" aria-label="${tk.isFocused ? t('panel.unfocusTask') : t('panel.focusTask')}">◎</button>
          <button type="button" class="task-icon-btn btn-danger-soft" data-del-task="${escapeHtml(tk.id)}" title="${t('panel.deleteTask')}" aria-label="${t('panel.deleteTask')}">✕</button>
        </div>
      `
        )
        .join('');

      tasksListEl.querySelectorAll('[data-toggle-task]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const id = cb.getAttribute('data-toggle-task');
          tasks = tasks.map((tk) => (tk.id === id ? { ...tk, done: cb.checked } : tk));
          saveTasks(tasks);
          renderTasks();
          syncCurrentFocusBanner();
          syncBadgeDot();
        });
      });

      tasksListEl.querySelectorAll('[data-focus-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-focus-task');
          const target = tasks.find((tk) => tk.id === id);
          const nextFocus = !(target && target.isFocused);
          tasks = tasks.map((tk) => ({
            ...tk,
            isFocused: tk.id === id ? nextFocus : false,
            done: tk.id === id && nextFocus ? false : tk.done,
          }));
          saveTasks(tasks);
          renderTasks();
          syncCurrentFocusBanner();
          syncBadgeDot();
        });
      });

      tasksListEl.querySelectorAll('[data-del-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-del-task');
          tasks = tasks.filter((tk) => tk.id !== id);
          saveTasks(tasks);
          renderTasks();
          syncCurrentFocusBanner();
          syncBadgeDot();
        });
      });
    }

    syncCurrentFocusBanner();
    syncBadgeDot();
  }

  notesTextarea.addEventListener('input', () => {
    notes = notesTextarea.value;
    saveNotes(notes);
    notesSavedBadge.textContent = t('panel.notesSaved');
    syncBadgeDot();
  });

  copyBtn.addEventListener('click', async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(notes);
      } else {
        notesTextarea.select();
        document.execCommand('copy');
      }
      if (onToast) onToast(t('toast.notesCopied'));
    } catch {
      if (onToast) onToast(t('toast.notesCopied'));
    }
  });

  clearBtn.addEventListener('click', () => {
    notes = '';
    notesTextarea.value = '';
    saveNotes('');
    syncBadgeDot();
    if (onToast) onToast(t('toast.notesCleared'));
  });

  taskForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = taskInput.value.trim();
    if (!text) return;
    const id = `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    tasks = [...tasks, { id, text: text.slice(0, 120), done: false, isFocused: false }];
    saveTasks(tasks);
    taskInput.value = '';
    renderTasks();
  });

  focusCompleteBtn.addEventListener('click', () => {
    const focused = tasks.find((tk) => tk.isFocused && !tk.done);
    if (!focused) return;
    tasks = tasks.map((tk) => (tk.id === focused.id ? { ...tk, done: true } : tk));
    saveTasks(tasks);
    renderTasks();
  });

  function open() {
    isOpenFlag = true;
    syncAttributes();
    if (onPanelToggle) onPanelToggle(true);
  }

  function close() {
    if (!isOpenFlag) return;
    isOpenFlag = false;
    syncAttributes();
    if (onPanelToggle) onPanelToggle(false);
  }

  function toggle() {
    if (isOpenFlag) close();
    else open();
  }

  function isDesktopPinnedMode() {
    return typeof window !== 'undefined' && window.innerWidth >= 1024 && Boolean(getPrefs().sidePanelPinned);
  }

  triggerBtn.addEventListener('click', toggle);
  edgeTabBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  backdropEl.addEventListener('click', close);

  pinBtn.addEventListener('click', () => {
    onTogglePin();
    syncAttributes();
    if (onPanelToggle) onPanelToggle(isOpenFlag);
  });

  syncAttributes();
  renderTasks();

  return {
    open,
    close,
    toggle,
    isOpen: () => isOpenFlag,
    isBlockingOverlay: () => isOpenFlag && !isDesktopPinnedMode(),
    refreshLang: () => {
      syncAttributes();
      renderTasks();
    },
    getData: () => ({ notes, tasks }),
    restoreData: ({ nextNotes, nextTasks }) => {
      if (typeof nextNotes === 'string') {
        notes = nextNotes;
        notesTextarea.value = notes;
        saveNotes(notes);
      }
      if (Array.isArray(nextTasks)) {
        tasks = normalizeTasks(nextTasks);
        saveTasks(tasks);
      }
      renderTasks();
    },
  };
}
