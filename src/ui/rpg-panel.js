import {
  PLANT_SPECIES,
  EXPEDITION_BIOMES,
  COMPANION_CREATURES,
  COMPANION_ACCESSORIES,
  AVATAR_FRAMES,
  TASK_DIFFICULTIES,
  xpRequiredForLevel,
} from '../core/gamification.js';

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function createRpgPanel({
  t,
  getPrefs,
  getGamification,
  getTasks,
  getStreak,
  onAddHabit,
  onCompleteHabit,
  onDeleteHabit,
  onAddMission,
  onToggleMission,
  onFocusMission,
  onDeleteMission,
  onBuyItem,
  onEquipItem,
  onCreateRealReward,
  onRedeemRealReward,
  onDeleteRealReward,
  onTabChange,
}) {
  const tabsBar = document.getElementById('side-panel-tabs');
  const tabNotesBtn = document.getElementById('btn-panel-tab-notes');
  const tabRpgBtn = document.getElementById('btn-panel-tab-rpg');
  const viewNotes = document.getElementById('panel-view-notes');
  const viewRpg = document.getElementById('panel-view-rpg');

  let activePanelTab = 'notes'; // 'notes' | 'rpg'
  let activeSubTab = 'habits'; // 'habits' | 'missions' | 'shop'

  function setPanelTab(tab) {
    const prefs = getPrefs();
    const resolved = prefs.rpgSystemEnabled && tab === 'rpg' ? 'rpg' : 'notes';
    activePanelTab = resolved;

    tabNotesBtn.classList.toggle('is-active', resolved === 'notes');
    tabRpgBtn.classList.toggle('is-active', resolved === 'rpg');
    viewNotes.hidden = resolved !== 'notes';
    viewRpg.hidden = resolved !== 'rpg';

    if (resolved === 'rpg') render();
    if (onTabChange) onTabChange(resolved);
  }

  tabNotesBtn.addEventListener('click', () => setPanelTab('notes'));
  tabRpgBtn.addEventListener('click', () => setPanelTab('rpg'));

  function buildCatalogItems() {
    const items = [];
    for (const s of PLANT_SPECIES) {
      if (s.cost > 0 || s.id === 'bonsai' || s.id === 'cactus') {
        items.push({ category: 'species', key: `species:${s.id}`, id: s.id, cost: s.cost, catLabel: t('rpg.catSpecies'), name: t(`species.${s.id}`) });
      }
    }
    for (const b of EXPEDITION_BIOMES) {
      items.push({ category: 'biome', key: `biome:${b.id}`, id: b.id, cost: b.cost, catLabel: t('rpg.catBiome'), name: t(`biome.${b.id}`) });
    }
    for (const c of COMPANION_CREATURES) {
      items.push({ category: 'creature', key: `creature:${c.id}`, id: c.id, cost: c.cost, catLabel: t('rpg.catCreature'), name: t(`creature.${c.id}`) });
    }
    for (const a of COMPANION_ACCESSORIES) {
      items.push({ category: 'accessory', key: `accessory:${a.id}`, id: a.id, cost: a.cost, catLabel: t('rpg.catAccessory'), name: t(`accessory.${a.id}`) });
    }
    for (const f of AVATAR_FRAMES) {
      items.push({ category: 'frame', key: `frame:${f.id}`, id: f.id, cost: f.cost, catLabel: t('rpg.catFrame'), name: t(`frame.${f.id}`) });
    }
    return items;
  }

  function isItemEquipped(g, category, id) {
    if (category === 'species') return g.selectedSpecies === id;
    if (category === 'biome') return g.selectedBiome === id;
    if (category === 'creature') return g.selectedCreature === id;
    if (category === 'frame') return g.equippedFrame === id;
    if (category === 'accessory') return g.equippedAccessories.includes(id);
    return false;
  }

  function render() {
    const prefs = getPrefs();
    tabsBar.hidden = !prefs.rpgSystemEnabled;
    if (!prefs.rpgSystemEnabled) {
      if (activePanelTab !== 'notes') setPanelTab('notes');
      return;
    }

    const g = getGamification();
    const xpReq = xpRequiredForLevel(g.level);
    const xpPct = Math.min(100, Math.round((g.xp / xpReq) * 100));
    const frameMeta = AVATAR_FRAMES.find((f) => f.id === g.equippedFrame) || AVATAR_FRAMES[0];
    const streak = getStreak ? getStreak() : 0;

    const hpHtml = g.philosophy === 'challenge'
      ? `
        <div class="rpg-bar-row" id="rpg-hp-row">
          <span style="min-width:68px;">${t('rpg.hp', { hp: g.hp, maxHp: g.maxHp })}</span>
          <div class="rpg-bar-track"><div class="rpg-bar-fill--hp" style="width:${Math.round((g.hp / g.maxHp) * 100)}%;"></div></div>
        </div>
      `
      : '';

    const titleHtml = g.activeTitle
      ? `<span style="font-size:0.72rem;color:var(--accent);font-weight:700;"> · ${escapeHtml(t(`title.${g.activeTitle}`))}</span>`
      : '';

    let subBodyHtml = '';
    if (activeSubTab === 'habits') {
      const habitsHtml = g.habits.length === 0
        ? `<p class="modal-subtitle" style="margin:4px 0 0;">${t('rpg.habitsEmpty')}</p>`
        : g.habits
            .map(
              (h) => `
            <div class="habit-row ${h.completedToday ? 'is-done' : ''}">
              <input type="checkbox" class="task-checkbox" data-complete-habit="${escapeHtml(h.id)}" ${h.completedToday ? 'checked disabled' : ''} aria-label="${escapeHtml(h.name)}">
              <span class="task-text" title="${escapeHtml(h.name)}">${escapeHtml(h.name)}</span>
              <span class="habit-streak-pill">${t('rpg.habitStreak', { days: h.streak })}</span>
              <button type="button" class="task-icon-btn btn-danger-soft" data-del-habit="${escapeHtml(h.id)}" aria-label="${t('tags.delete')}">✕</button>
            </div>
          `
            )
            .join('');

      subBodyHtml = `
        <section class="panel-card">
          <form class="task-add-form" id="form-new-habit">
            <input type="text" class="input-box" id="input-new-habit" maxlength="64" placeholder="${escapeHtml(t('rpg.habitPlaceholder'))}">
            <button type="submit" class="btn-primary" id="btn-add-habit" style="height:38px;padding:0 12px;font-size:0.8rem;">${t('rpg.addHabit')}</button>
          </form>
          <div class="tasks-list">${habitsHtml}</div>
        </section>
      `;
    } else if (activeSubTab === 'missions') {
      const tasks = getTasks();
      const tasksHtml = tasks.length === 0
        ? `<p class="modal-subtitle" style="margin:4px 0 0;">${t('panel.tasksEmpty')}</p>`
        : tasks
            .map((tk) => {
              const diff = tk.difficulty || 'medium';
              const xpVal = TASK_DIFFICULTIES[diff]?.xp || 30;
              return `
                <div class="task-item ${tk.done ? 'is-done' : ''} ${tk.isFocused ? 'is-focused' : ''}">
                  <input type="checkbox" class="task-checkbox" data-rpg-toggle-task="${escapeHtml(tk.id)}" ${tk.done ? 'checked' : ''} aria-label="${escapeHtml(tk.text)}">
                  <span class="task-text" title="${escapeHtml(tk.text)}">${escapeHtml(tk.text)}</span>
                  <span class="diff-pill">+${xpVal}</span>
                  <button type="button" class="task-icon-btn ${tk.isFocused ? 'is-active' : ''}" data-rpg-focus-task="${escapeHtml(tk.id)}" title="${t('panel.focusTask')}">◎</button>
                  <button type="button" class="task-icon-btn btn-danger-soft" data-rpg-del-task="${escapeHtml(tk.id)}" title="${t('panel.deleteTask')}">✕</button>
                </div>
              `;
            })
            .join('');

      subBodyHtml = `
        <section class="panel-card">
          <form id="form-new-mission" style="display:flex;flex-direction:column;gap:7px;">
            <input type="text" class="input-box" id="input-new-mission" maxlength="120" placeholder="${escapeHtml(t('panel.taskPlaceholder'))}">
            <div style="display:flex;gap:7px;">
              <select class="difficulty-select" id="select-mission-difficulty" style="flex:1;height:36px;">
                <option value="easy">${t('rpg.diffEasy')}</option>
                <option value="medium" selected>${t('rpg.diffMedium')}</option>
                <option value="hard">${t('rpg.diffHard')}</option>
              </select>
              <button type="submit" class="btn-primary" id="btn-add-mission" style="height:36px;padding:0 14px;font-size:0.8rem;">${t('panel.addTask')}</button>
            </div>
          </form>
          <div class="tasks-list">${tasksHtml}</div>
        </section>
      `;
    } else {
      const collectibles = buildCatalogItems();
      const collectiblesHtml = collectibles
        .map((item) => {
          const owned = g.unlockedItems.includes(item.key);
          const equipped = isItemEquipped(g, item.category, item.id);
          let actionBtn = '';
          if (!owned) {
            actionBtn = `<button type="button" class="pill-btn" style="height:28px;padding:0 10px;font-size:0.74rem;" data-buy-key="${escapeHtml(item.key)}" data-buy-cost="${item.cost}">${t('rpg.buy', { cost: item.cost })}</button>`;
          } else if (equipped) {
            actionBtn = `<button type="button" class="pill-btn is-active" style="height:28px;padding:0 10px;font-size:0.74rem;" data-equip-cat="${item.category}" data-equip-id="${item.id}">${t('rpg.equipped')}</button>`;
          } else {
            actionBtn = `<button type="button" class="pill-btn" style="height:28px;padding:0 10px;font-size:0.74rem;" data-equip-cat="${item.category}" data-equip-id="${item.id}">${t('rpg.equip')}</button>`;
          }
          return `
            <div class="shop-item-row">
              <div style="min-width:0;">
                <div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(item.name)}</div>
                <div style="font-size:0.7rem;color:var(--text-muted);">${escapeHtml(item.catLabel)}</div>
              </div>
              ${actionBtn}
            </div>
          `;
        })
        .join('');

      const rewardsHtml = g.realRewards.length === 0
        ? `<p class="modal-subtitle" style="margin:4px 0 0;">${t('rpg.rewardsEmpty')}</p>`
        : g.realRewards
            .map(
              (r) => `
            <div class="shop-item-row">
              <div style="min-width:0;">
                <div style="font-weight:600;">${escapeHtml(r.name)}</div>
                ${r.redeemedCount > 0 ? `<div style="font-size:0.7rem;color:var(--text-muted);">${t('rpg.redeemedCount', { count: r.redeemedCount })}</div>` : ''}
              </div>
              <div style="display:flex;align-items:center;gap:5px;">
                <button type="button" class="pill-btn is-active" style="height:28px;padding:0 10px;font-size:0.74rem;" data-redeem-reward="${escapeHtml(r.id)}">${t('rpg.redeem', { cost: r.cost })}</button>
                <button type="button" class="task-icon-btn btn-danger-soft" data-del-reward="${escapeHtml(r.id)}" aria-label="${t('tags.delete')}">✕</button>
              </div>
            </div>
          `
            )
            .join('');

      subBodyHtml = `
        <section class="panel-card">
          <h3 class="section-label" style="margin:0;">${t('rpg.shopRealRewards')}</h3>
          <form id="form-new-reward" style="display:flex;gap:6px;">
            <input type="text" class="input-box" id="input-reward-name" maxlength="64" placeholder="${escapeHtml(t('rpg.rewardPlaceholder'))}" style="flex:1;min-width:0;">
            <input type="number" class="input-box" id="input-reward-cost" min="1" max="10000" value="50" style="width:68px;" aria-label="${escapeHtml(t('rpg.rewardCostPlaceholder'))}">
            <button type="submit" class="btn-primary" id="btn-create-reward" style="height:38px;padding:0 11px;font-size:0.78rem;">+</button>
          </form>
          <div class="shop-grid">${rewardsHtml}</div>
        </section>

        <section class="panel-card">
          <h3 class="section-label" style="margin:0;">${t('rpg.shopCollectibles')}</h3>
          <div class="shop-grid">${collectiblesHtml}</div>
        </section>
      `;
    }

    viewRpg.innerHTML = `
      <section class="rpg-profile-card">
        <div class="rpg-profile-top">
          <div class="rpg-avatar-badge" style="border-color:${frameMeta.ring};">${g.level}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-size:0.86rem;font-weight:700;">
              <span id="rpg-level-label">${t('rpg.level', { level: g.level })}</span>${titleHtml}
            </div>
            <div style="font-size:0.74rem;color:var(--text-secondary);">
              <span id="rpg-coins-label">${t('rpg.sparks', { coins: g.coins })}</span> · 🔥 ${streak}d
            </div>
          </div>
        </div>
        <div class="rpg-bars">
          <div class="rpg-bar-row">
            <span style="min-width:68px;">${t('rpg.xpBar', { xp: g.xp, req: xpReq })}</span>
            <div class="rpg-bar-track"><div class="rpg-bar-fill--xp" style="width:${xpPct}%;"></div></div>
          </div>
          ${hpHtml}
        </div>
      </section>

      <div class="rpg-subtabs">
        <button type="button" class="rpg-subtab-btn ${activeSubTab === 'habits' ? 'is-active' : ''}" id="btn-rpg-sub-habits" data-rpg-sub="habits">${t('rpg.subHabits')}</button>
        <button type="button" class="rpg-subtab-btn ${activeSubTab === 'missions' ? 'is-active' : ''}" id="btn-rpg-sub-missions" data-rpg-sub="missions">${t('rpg.subMissions')}</button>
        <button type="button" class="rpg-subtab-btn ${activeSubTab === 'shop' ? 'is-active' : ''}" id="btn-rpg-sub-shop" data-rpg-sub="shop">${t('rpg.subShop')}</button>
      </div>

      ${subBodyHtml}
    `;

    viewRpg.querySelectorAll('[data-rpg-sub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.getAttribute('data-rpg-sub');
        render();
      });
    });

    if (activeSubTab === 'habits') {
      document.getElementById('form-new-habit').addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('input-new-habit');
        const name = inp.value.trim();
        if (!name) return;
        onAddHabit(name);
        render();
      });

      viewRpg.querySelectorAll('[data-complete-habit]').forEach((cb) => {
        cb.addEventListener('change', () => {
          onCompleteHabit(cb.getAttribute('data-complete-habit'));
          render();
        });
      });

      viewRpg.querySelectorAll('[data-del-habit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onDeleteHabit(btn.getAttribute('data-del-habit'));
          render();
        });
      });
    } else if (activeSubTab === 'missions') {
      document.getElementById('form-new-mission').addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = document.getElementById('input-new-mission');
        const diff = document.getElementById('select-mission-difficulty').value;
        const text = inp.value.trim();
        if (!text) return;
        onAddMission(text, diff);
        render();
      });

      viewRpg.querySelectorAll('[data-rpg-toggle-task]').forEach((cb) => {
        cb.addEventListener('change', () => {
          onToggleMission(cb.getAttribute('data-rpg-toggle-task'), cb.checked);
          render();
        });
      });

      viewRpg.querySelectorAll('[data-rpg-focus-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onFocusMission(btn.getAttribute('data-rpg-focus-task'));
          render();
        });
      });

      viewRpg.querySelectorAll('[data-rpg-del-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onDeleteMission(btn.getAttribute('data-rpg-del-task'));
          render();
        });
      });
    } else {
      document.getElementById('form-new-reward').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('input-reward-name').value.trim();
        const cost = Number(document.getElementById('input-reward-cost').value);
        if (!name) return;
        onCreateRealReward({ name, cost });
        render();
      });

      viewRpg.querySelectorAll('[data-buy-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onBuyItem(btn.getAttribute('data-buy-key'), Number(btn.getAttribute('data-buy-cost')));
          render();
        });
      });

      viewRpg.querySelectorAll('[data-equip-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onEquipItem(btn.getAttribute('data-equip-cat'), btn.getAttribute('data-equip-id'));
          render();
        });
      });

      viewRpg.querySelectorAll('[data-redeem-reward]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onRedeemRealReward(btn.getAttribute('data-redeem-reward'));
          render();
        });
      });

      viewRpg.querySelectorAll('[data-del-reward]').forEach((btn) => {
        btn.addEventListener('click', () => {
          onDeleteRealReward(btn.getAttribute('data-del-reward'));
          render();
        });
      });
    }
  }

  return {
    render,
    setPanelTab,
    getActivePanelTab: () => activePanelTab,
  };
}
