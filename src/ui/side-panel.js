import { loadNotes, saveNotes, loadTasks, saveTasks, normalizeTasks } from '../core/storage.js';
import { TASK_DIFFICULTIES } from '../core/gamification.js';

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
  onTaskXpClaim,
  onTasksChange,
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
  const taskDiffSelect = document.getElementById('select-task-difficulty');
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
    const prefs = getPrefs();
    const pinned = Boolean(prefs.sidePanelPinned);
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

    if (taskDiffSelect) {
      taskDiffSelect.hidden = !prefs.rpgSystemEnabled;
    }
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

  function addTask(text, difficulty = 'medium') {
    const clean = String(text || '').trim();
    if (!clean) return;
    const id = `task-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const safeDiff = difficulty === 'easy' || difficulty === 'hard' ? difficulty : 'medium';
    tasks = [...tasks, { id, text: clean.slice(0, 120), done: false, isFocused: false, difficulty: safeDiff, xpClaimed: false }];
    saveTasks(tasks);
    renderTasks();
    if (onTasksChange) onTasksChange(tasks);
  }

  function toggleTask(id, nextDone) {
    let awardedTask = null;
    tasks = tasks.map((tk) => {
      if (tk.id !== id) return tk;
      let xpClaimed = tk.xpClaimed;
      if (nextDone && !tk.xpClaimed && getPrefs().rpgSystemEnabled) {
        xpClaimed = true;
        awardedTask = tk;
      }
      return { ...tk, done: nextDone, xpClaimed };
    });
    saveTasks(tasks);
    if (awardedTask && onTaskXpClaim) {
      onTaskXpClaim(awardedTask);
    }
    renderTasks();
    if (onTasksChange) onTasksChange(tasks);
  }

  function focusTask(id) {
    const target = tasks.find((tk) => tk.id === id);
    const nextFocus = !(target && target.isFocused);
    tasks = tasks.map((tk) => ({
      ...tk,
      isFocused: tk.id === id ? nextFocus : false,
      done: tk.id === id && nextFocus ? false : tk.done,
    }));
    saveTasks(tasks);
    renderTasks();
    if (onTasksChange) onTasksChange(tasks);
  }

  function deleteTask(id) {
    tasks = tasks.filter((tk) => tk.id !== id);
    saveTasks(tasks);
    renderTasks();
    if (onTasksChange) onTasksChange(tasks);
  }

  function renderTasks() {
    const prefs = getPrefs();
    const total = tasks.length;
    const doneCount = tasks.filter((tk) => tk.done).length;
    tasksCounterEl.textContent = `${doneCount}/${total}`;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    tasksProgressFill.style.width = `${pct}%`;

    if (total === 0) {
      tasksListEl.innerHTML = `<p class="modal-subtitle" style="margin:4px 0 0;">${t('panel.tasksEmpty')}</p>`;
    } else {
      tasksListEl.innerHTML = tasks
        .map((tk) => {
          const xpBadge = prefs.rpgSystemEnabled
            ? `<span class="diff-pill">+${TASK_DIFFICULTIES[tk.difficulty || 'medium'].xp}</span>`
            : '';
          return `
            <div class="task-item ${tk.done ? 'is-done' : ''} ${tk.isFocused ? 'is-focused' : ''}" data-task-id="${escapeHtml(tk.id)}">
              <input type="checkbox" class="task-checkbox" data-toggle-task="${escapeHtml(tk.id)}" ${tk.done ? 'checked' : ''} aria-label="${escapeHtml(tk.text)}">
              <span class="task-text" title="${escapeHtml(tk.text)}">${escapeHtml(tk.text)}</span>
              ${xpBadge}
              <button type="button" class="task-icon-btn ${tk.isFocused ? 'is-active' : ''}" data-focus-task="${escapeHtml(tk.id)}" title="${tk.isFocused ? t('panel.unfocusTask') : t('panel.focusTask')}" aria-label="${tk.isFocused ? t('panel.unfocusTask') : t('panel.focusTask')}">◎</button>
              <button type="button" class="task-icon-btn btn-danger-soft" data-del-task="${escapeHtml(tk.id)}" title="${t('panel.deleteTask')}" aria-label="${t('panel.deleteTask')}">✕</button>
            </div>
          `;
        })
        .join('');

      tasksListEl.querySelectorAll('[data-toggle-task]').forEach((cb) => {
        cb.addEventListener('change', () => {
          toggleTask(cb.getAttribute('data-toggle-task'), cb.checked);
        });
      });

      tasksListEl.querySelectorAll('[data-focus-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          focusTask(btn.getAttribute('data-focus-task'));
        });
      });

      tasksListEl.querySelectorAll('[data-del-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          deleteTask(btn.getAttribute('data-del-task'));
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
    const diff = taskDiffSelect && !taskDiffSelect.hidden ? taskDiffSelect.value : 'medium';
    addTask(text, diff);
    taskInput.value = '';
  });

  focusCompleteBtn.addEventListener('click', () => {
    const focused = tasks.find((tk) => tk.isFocused && !tk.done);
    if (!focused) return;
    toggleTask(focused.id, true);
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
    getTasks: () => tasks,
    addTask,
    toggleTask,
    focusTask,
    deleteTask,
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
