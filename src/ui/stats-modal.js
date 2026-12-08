import { computeStats, formatDurationCompact } from '../core/stats.js';
import { resolveTagDisplayName } from '../core/storage.js';
import { localDateKey } from '../core/timer-engine.js';
import { renderPlantMiniSvg } from './scene-renderer.js';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createStatsModal({
  t,
  getPrefs,
  getSessions,
  getGamification,
  onDeleteSession,
  onUpdateSessionTag,
  onExportBackup,
  onImportBackupFile,
  onClearHistory,
  onModalToggle,
}) {
  const openBtn = document.getElementById('btn-stats-modal');
  const backdrop = document.getElementById('modal-stats');
  const closeBtn = document.getElementById('btn-close-stats');
  const bodyEl = document.getElementById('stats-modal-body');
  const importInput = document.getElementById('input-import-json');

  let confirmClearArmed = false;
  let activeTab = 'dashboard'; // 'dashboard' | 'garden'
  let gardenFilter = 'all'; // 'all' | 'week' | 'month'

  function buildDonutSvg(tagBreakdown) {
    const r = 52;
    const circ = 2 * Math.PI * r;
    const totalMs = tagBreakdown.reduce((acc, item) => acc + item.focusMs, 0);

    if (totalMs <= 0) {
      return `
        <svg class="donut-svg" viewBox="0 0 140 140" aria-hidden="true">
          <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--surface-border)" stroke-width="18"></circle>
        </svg>
      `;
    }

    let offsetAcc = 0;
    const arcs = tagBreakdown
      .map((item) => {
        const len = (item.focusMs / totalMs) * circ;
        const dashArray = `${len.toFixed(2)} ${(circ - len).toFixed(2)}`;
        const dashOffset = (-offsetAcc).toFixed(2);
        offsetAcc += len;
        return `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${escapeHtml(item.color)}" stroke-width="18" stroke-dasharray="${dashArray}" stroke-dashoffset="${dashOffset}"></circle>`;
      })
      .join('');

    return `
      <svg class="donut-svg" viewBox="0 0 140 140" aria-label="${t('stats.tagsTitle')}">
        <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--surface-border)" stroke-width="18"></circle>
        ${arcs}
      </svg>
    `;
  }

  function filterGardenEntries(garden = []) {
    if (gardenFilter === 'all') return garden;
    const now = new Date();
    if (gardenFilter === 'week') {
      const day = now.getDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
      const monKey = localDateKey(mon.getTime());
      return garden.filter((g) => g.dateKey >= monKey);
    }
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthKey = localDateKey(monthStart.getTime());
    return garden.filter((g) => g.dateKey >= monthKey);
  }

  function renderGardenHtml() {
    const g = getGamification ? getGamification() : { garden: [] };
    const filtered = filterGardenEntries(g.garden || []);

    const cardsHtml = filtered.length === 0
      ? `<p class="modal-subtitle" style="margin:6px 0 0;">${t('garden.empty')}</p>`
      : `<div class="garden-grid">${filtered
          .map(
            (entry) => `
          <div class="garden-card">
            ${renderPlantMiniSvg(entry.speciesId, entry.stage)}
            <div class="garden-card-name">${escapeHtml(t(`species.${entry.speciesId}`))}</div>
            <div class="garden-card-meta">${escapeHtml(entry.dateKey)} · ${formatDurationCompact(entry.focusMs)}</div>
          </div>
        `
          )
          .join('')}</div>`;

    return `
      <section style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <div class="modal-tabs-bar">
          <button type="button" class="mode-tab ${gardenFilter === 'all' ? 'is-active' : ''}" data-garden-filter="all" style="height:28px;padding:0 12px;font-size:0.78rem;">${t('garden.filterAll')}</button>
          <button type="button" class="mode-tab ${gardenFilter === 'week' ? 'is-active' : ''}" data-garden-filter="week" style="height:28px;padding:0 12px;font-size:0.78rem;">${t('garden.filterWeek')}</button>
          <button type="button" class="mode-tab ${gardenFilter === 'month' ? 'is-active' : ''}" data-garden-filter="month" style="height:28px;padding:0 12px;font-size:0.78rem;">${t('garden.filterMonth')}</button>
        </div>
        <span style="font-size:0.8rem;font-weight:600;color:var(--text-secondary);">${t('garden.count', { count: filtered.length })}</span>
      </section>
      <section>${cardsHtml}</section>
    `;
  }

  function render() {
    const prefs = getPrefs();
    const sessions = getSessions();
    const stats = computeStats(
      sessions,
      prefs.tags,
      Date.now(),
      (tag) => resolveTagDisplayName(tag, t)
    );

    const modalTabsHtml = `
      <div class="modal-tabs-bar">
        <button type="button" class="mode-tab ${activeTab === 'dashboard' ? 'is-active' : ''}" id="btn-stats-tab-dashboard" data-stats-tab="dashboard" style="height:30px;padding:0 14px;font-size:0.8rem;">${t('stats.tabDashboard')}</button>
        <button type="button" class="mode-tab ${activeTab === 'garden' ? 'is-active' : ''}" id="btn-stats-tab-garden" data-stats-tab="garden" style="height:30px;padding:0 14px;font-size:0.8rem;">${t('stats.tabGarden')}</button>
      </div>
    `;

    if (activeTab === 'garden') {
      bodyEl.innerHTML = `${modalTabsHtml}${renderGardenHtml()}`;
      bodyEl.querySelectorAll('[data-stats-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.getAttribute('data-stats-tab');
          render();
        });
      });
      bodyEl.querySelectorAll('[data-garden-filter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          gardenFilter = btn.getAttribute('data-garden-filter');
          render();
        });
      });
      return;
    }

    const ratioHtml = stats.focusRatio === null
      ? `<p class="modal-subtitle" style="margin:0;">${t('stats.ratioEmpty')}</p>`
      : `
        <div class="ratio-bar">
          <div class="ratio-focus" style="width:${stats.focusRatio}%;"></div>
          <div class="ratio-break" style="width:${100 - stats.focusRatio}%;"></div>
        </div>
        <div class="ratio-legend">
          <span>${t('stats.focusLabel')}: <strong>${stats.focusRatio}%</strong> (${formatDurationCompact(stats.totalFocusMs)})</span>
          <span>${t('stats.breakLabel')}: <strong>${100 - stats.focusRatio}%</strong> (${formatDurationCompact(stats.totalBreakMs)})</span>
        </div>
      `;

    const heatmapCellsHtml = stats.heatmap
      .map((cell) => {
        const label = t('stats.heatmapCell', {
          date: cell.dateKey,
          duration: formatDurationCompact(cell.focusMs),
        });
        const cls = ['heat-cell'];
        if (cell.isFuture) cls.push('is-future');
        if (cell.isToday) cls.push('is-today');
        return `<button type="button" class="${cls.join(' ')}" data-level="${cell.level}" data-heat-label="${escapeHtml(label)}" title="${escapeHtml(label)}" aria-label="${escapeHtml(label)}"></button>`;
      })
      .join('');

    const tagsHtml = stats.tagBreakdown.length === 0
      ? `<p class="modal-subtitle" style="margin:0;">${t('stats.tagsEmpty')}</p>`
      : `
        <div class="tag-chart-row">
          ${buildDonutSvg(stats.tagBreakdown)}
          <div class="tag-breakdown-list">
            ${stats.tagBreakdown
              .map(
                (item) => `
              <div class="tag-bar-item">
                <div class="tag-bar-head">
                  <span style="display:inline-flex;align-items:center;gap:7px;">
                    <span class="tag-dot" style="background:${escapeHtml(item.color)};"></span>
                    <span>${escapeHtml(item.name)}${item.isDeleted ? ` (${t('stats.deletedLabel')})` : ''}</span>
                  </span>
                  <span>${formatDurationCompact(item.focusMs)} · ${item.percent}%</span>
                </div>
                <div class="tag-bar-track">
                  <div class="tag-bar-fill" style="width:${Math.max(3, item.percent)}%;background:${escapeHtml(item.color)};"></div>
                </div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;

    const recentSlice = sessions.slice(0, 10);
    const tagMap = new Map(prefs.tags.map((tg) => [tg.id, tg]));
    const recentHtml = recentSlice.length === 0
      ? `<p class="modal-subtitle" style="margin:0;">${t('stats.tagsEmpty')}</p>`
      : `<div class="recent-sessions-list">${recentSlice
          .map((s) => {
            const activeTag = tagMap.get(s.tagId);
            const tagLabel = activeTag ? resolveTagDisplayName(activeTag, t) : (s.tagName || s.tagId);
            const tagColor = activeTag ? activeTag.color : (s.tagColor || '#e86f3a');

            const optionsHtml = prefs.tags
              .map(
                (tg) => `<option value="${escapeHtml(tg.id)}" ${tg.id === s.tagId ? 'selected' : ''}>${escapeHtml(resolveTagDisplayName(tg, t))}</option>`
              )
              .join('');

            return `
              <div class="session-item">
                <div class="session-item-meta">
                  <span class="tag-dot" style="background:${escapeHtml(tagColor)};"></span>
                  <div>
                    <div style="font-weight:600;">${escapeHtml(tagLabel)} · ${t(`mode.${s.mode}`)}</div>
                    <div style="font-size:0.74rem;color:var(--text-secondary);">${escapeHtml(s.dateKey)} · ${formatDurationCompact(s.focusMs)}${s.breakMs > 0 ? ` (+${formatDurationCompact(s.breakMs)} ${t('stats.breakLabel').toLowerCase()})` : ''}</div>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <select class="session-tag-select" data-edit-session-tag="${escapeHtml(s.id)}" aria-label="${escapeHtml(t('stats.changeTagAria'))}">
                    ${!activeTag ? `<option value="${escapeHtml(s.tagId)}" selected>${escapeHtml(tagLabel)}</option>` : ''}
                    ${optionsHtml}
                  </select>
                  <button type="button" class="pill-btn btn-danger-soft" style="height:28px;padding:0 9px;font-size:0.75rem;" data-del-session="${escapeHtml(s.id)}" aria-label="${t('stats.deleteSession')}">✕</button>
                </div>
              </div>
            `;
          })
          .join('')}</div>`;

    bodyEl.innerHTML = `
      ${modalTabsHtml}
      <section class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">${t('stats.today')}</div>
          <div class="kpi-value" id="kpi-today">${formatDurationCompact(stats.todayFocusMs)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${t('stats.week')}</div>
          <div class="kpi-value" id="kpi-week">${formatDurationCompact(stats.weekFocusMs)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${t('stats.month')}</div>
          <div class="kpi-value" id="kpi-month">${formatDurationCompact(stats.monthFocusMs)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${t('stats.streak')}</div>
          <div class="kpi-value" id="kpi-streak">${t('stats.daysUnit', { days: stats.currentStreak })}</div>
          <div class="kpi-sub">${t('stats.bestStreak', { days: stats.bestStreak })}</div>
        </div>
      </section>

      <section>
        <h3 class="section-label">${t('stats.ratioTitle')}</h3>
        ${ratioHtml}
      </section>

      <section>
        <h3 class="section-label">${t('stats.heatmapTitle')}</h3>
        <div class="heatmap-wrap">
          <div class="heatmap-grid" id="stats-heatmap-grid">${heatmapCellsHtml}</div>
          <div class="heatmap-footer">
            <span id="heatmap-hover-readout">${t('stats.sessionsCount', { count: stats.sessionCount })}</span>
            <span class="heatmap-scale">
              <span>${t('stats.heatmapLess')}</span>
              <span class="heat-cell" data-level="0"></span>
              <span class="heat-cell" data-level="1"></span>
              <span class="heat-cell" data-level="2"></span>
              <span class="heat-cell" data-level="3"></span>
              <span class="heat-cell" data-level="4"></span>
              <span>${t('stats.heatmapMore')}</span>
            </span>
          </div>
        </div>
      </section>

      <section>
        <h3 class="section-label">${t('stats.tagsTitle')}</h3>
        ${tagsHtml}
      </section>

      <section>
        <h3 class="section-label">${t('stats.recentTitle')}</h3>
        ${recentHtml}
      </section>

      <section>
        <h3 class="section-label">${t('stats.backupTitle')}</h3>
        <p class="modal-subtitle" style="margin:0 0 10px;">${t('stats.backupDesc')}</p>
        <div class="backup-actions">
          <button type="button" class="btn-primary" id="btn-export-json" style="height:38px;padding:0 16px;font-size:0.86rem;">${t('stats.exportJson')}</button>
          <button type="button" class="btn-secondary" id="btn-import-json" style="height:38px;padding:0 16px;font-size:0.86rem;">${t('stats.importJson')}</button>
          <button type="button" class="btn-ghost btn-danger-soft" id="btn-clear-history" style="height:38px;margin-left:auto;">${confirmClearArmed ? t('stats.confirmClear') : t('stats.clearAll')}</button>
        </div>
      </section>
    `;

    bodyEl.querySelectorAll('[data-stats-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-stats-tab');
        render();
      });
    });

    const hoverReadout = document.getElementById('heatmap-hover-readout');
    bodyEl.querySelectorAll('#stats-heatmap-grid .heat-cell').forEach((cell) => {
      const showDetail = () => {
        hoverReadout.textContent = cell.getAttribute('data-heat-label');
      };
      cell.addEventListener('mouseenter', showDetail);
      cell.addEventListener('focus', showDetail);
      cell.addEventListener('click', showDetail);
    });

    bodyEl.querySelectorAll('[data-edit-session-tag]').forEach((sel) => {
      sel.addEventListener('change', async () => {
        await onUpdateSessionTag(sel.getAttribute('data-edit-session-tag'), sel.value);
        render();
      });
    });

    bodyEl.querySelectorAll('[data-del-session]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await onDeleteSession(btn.getAttribute('data-del-session'));
        render();
      });
    });

    document.getElementById('btn-export-json').addEventListener('click', onExportBackup);
    document.getElementById('btn-import-json').addEventListener('click', () => {
      importInput.click();
    });

    const clearBtn = document.getElementById('btn-clear-history');
    clearBtn.addEventListener('click', async () => {
      if (!confirmClearArmed) {
        confirmClearArmed = true;
        clearBtn.textContent = t('stats.confirmClear');
        return;
      }
      confirmClearArmed = false;
      await onClearHistory();
      render();
    });
  }

  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    importInput.value = '';
    if (!file) return;
    await onImportBackupFile(file);
    if (!backdrop.hidden) render();
  });

  function open() {
    confirmClearArmed = false;
    render();
    backdrop.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    if (onModalToggle) onModalToggle(true);
  }

  function close() {
    if (backdrop.hidden) return;
    confirmClearArmed = false;
    backdrop.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    if (onModalToggle) onModalToggle(false);
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  return {
    open,
    close,
    isOpen: () => !backdrop.hidden,
    refreshIfOpen: () => {
      if (!backdrop.hidden) render();
    },
  };
}
