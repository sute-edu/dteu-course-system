/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 2: Приймальна комісія
 * Робота виключно з реальними даними Supabase (без демо-даних і KPI-дашбордів)
 * ============================================================================
 */

window.M2Admissions = (function () {
  'use strict';

  const STUDY_FORMS = { day: 'Денна', remote: 'Дистанційна' };
  const FOURTH_SUBJECTS = ['Іноземна мова', 'Біологія', 'Географія', 'Фізика', 'Хімія', 'Українська література'];
  const PRIVILEGE_LABELS = {
    none: 'Без пільг',
    military_active: 'Чинні військовослужбовці',
    veteran_2022: 'Ветерани (після 24.02.2022)',
    captivity_released: 'Звільнені з полону',
    tot_combat_zone: 'Мешканці ТОТ / зон бойових дій',
    idp: 'ВПО',
    abroad: 'Особи за кордоном'
  };
  const STATUS_META = {
    new: { label: 'Нова', badge: 'badge-primary' },
    verified: { label: 'Верифіковано', badge: 'badge-warning' },
    enrolled: { label: 'Зараховано ✓', badge: 'badge-success' },
    rejected: { label: 'Відхилено', badge: 'badge-danger' }
  };

  const state = {
    applicants: [],
    selectedIds: new Set(),
    filter: { type: 'all', value: 'all' },
    searchQuery: '',
    currentMode: 'm2-1'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function formatDateUA(isoDate) {
    if (!isoDate) return '—';
    const d = String(isoDate).slice(0, 10).split('-');
    return d.length === 3 ? `${d[2]}.${d[1]}.${d[0]}` : isoDate;
  }

  function generateRegNumber() {
    return `ЗВ-2027-${String(Math.floor(1000 + Math.random() * 8999))}`;
  }

  async function loadApplicants() {
    if (!window.db) {
      state.applicants = [];
      return;
    }
    try {
      const { data, error } = await window.db
        .from('applicants')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) {
        console.warn('[M2] applicants error:', error.message);
        state.applicants = [];
        return;
      }
      state.applicants = Array.isArray(data) ? data : [];
    } catch (err) {
      console.warn('[M2] applicants exception:', err);
      state.applicants = [];
    }
  }

  function getFilteredApplicants() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.applicants.filter((a) => {
      if (state.filter.type === 'study_form' && a.study_form !== state.filter.value) return false;
      if (state.filter.type === 'fourth_subject' && a.fourth_subject !== state.filter.value) return false;
      if (state.filter.type === 'privilege_type' && a.privilege_type !== state.filter.value) return false;
      if (state.filter.type === 'needs_dorm' && String(Boolean(a.needs_dorm)) !== state.filter.value) return false;
      if (state.filter.type === 'status' && a.status !== state.filter.value) return false;
      if (q) {
        const hay = `${a.reg_number} ${a.full_name} ${a.rnokpp} ${a.school_name} ${a.school_edbo_code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function countBy(predicate) {
    return state.applicants.filter(predicate).length;
  }

  async function renderApplications(container) {
    state.currentMode = 'm2-1';
    state.filter = { type: 'all', value: 'all' };
    await renderWorkspace(container);
  }

  async function renderPrivileges(container) {
    state.currentMode = 'm2-2';
    state.filter = { type: 'all', value: 'all' };
    await renderWorkspace(container);
  }

  async function renderTransfer(container) {
    state.currentMode = 'm2-3';
    state.filter = { type: 'status', value: 'verified' };
    await renderWorkspace(container);
  }

  async function renderWorkspace(container) {
    if (!container) return;
    await loadApplicants();

    const heading =
      state.currentMode === 'm2-2'
        ? 'Верифікація пільг та гуртожитку'
        : state.currentMode === 'm2-3'
          ? 'Звітність та зарахування'
          : 'База заяв вступників';

    container.innerHTML = `
      <div class="master-detail-grid ratio-25-75">
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-filter"></i> Фільтр вступників</h3>
          </div>
          <div class="box-body" style="padding: 10px;" id="m2-filter-tree">
            ${renderFilterTreeHtml()}
          </div>
        </div>

        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-list-check"></i> ${heading}</h3>
            <span class="badge badge-primary" id="m2-shown-count">Показано: 0</span>
          </div>

          <div class="box-body" style="padding: 10px;">
            <div class="toolbar" style="margin-bottom: 10px; padding: 8px 10px; box-shadow: none;">
              <button type="button" class="btn btn-success btn-sm" id="btn-m2-add">
                <i class="fa-solid fa-plus"></i> Зареєструвати заяву
              </button>
              <input
                type="text"
                id="m2-search-input"
                class="form-control"
                style="height: 28px; min-width: 210px; flex: 1;"
                placeholder="Пошук: ПІБ, РНОКПП, ЗВ-2027-..."
                value="${escapeHtml(state.searchQuery)}"
              />
              <button type="button" class="btn btn-primary btn-sm" id="btn-m2-bulk-enroll">
                <i class="fa-solid fa-people-arrows"></i> Масовий трансфер
              </button>
              <button type="button" class="btn btn-default btn-sm" id="btn-m2-export-csv">
                <i class="fa-solid fa-file-csv"></i> CSV
              </button>
              <button type="button" class="btn btn-default btn-sm" id="btn-m2-print-report">
                <i class="fa-solid fa-print"></i> Друк
              </button>
            </div>

            <div class="table-responsive">
              <table class="table table-bordered" id="m2-applicants-table" style="font-size: 12px;">
                <thead>
                  <tr>
                    <th style="width: 30px; text-align: center;"><input type="checkbox" id="m2-check-all" /></th>
                    <th>Реєстр. №</th>
                    <th>ПІБ вступника</th>
                    <th>Школа / ЄДЕБО</th>
                    <th>Форма</th>
                    <th>4-й предмет</th>
                    <th>Пільга</th>
                    <th style="text-align: center;">Гуртож.</th>
                    <th>Статус</th>
                    <th style="min-width: 195px;">Дії</th>
                  </tr>
                </thead>
                <tbody id="m2-applicants-tbody"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    bindFilterTreeEvents();
    renderTableRows();

    document.getElementById('btn-m2-add').addEventListener('click', () => {
      openApplicantModal(null, () => renderWorkspace(container));
    });
    document.getElementById('m2-search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderTableRows();
    });
    document.getElementById('m2-check-all').addEventListener('change', (e) => {
      const rows = getFilteredApplicants();
      if (e.target.checked) rows.forEach((r) => state.selectedIds.add(r.id));
      else rows.forEach((r) => state.selectedIds.delete(r.id));
      renderTableRows();
    });
    document.getElementById('btn-m2-bulk-enroll').addEventListener('click', () => {
      const ids = Array.from(state.selectedIds);
      if (ids.length === 0) {
        window.UXCore.showToast('warning', 'Нічого не вибрано', 'Позначте чекбоксами вступників для зарахування.');
        return;
      }
      openEnrollOrderModal(state.applicants.filter((a) => ids.includes(a.id)), () => renderWorkspace(container));
    });
    document.getElementById('btn-m2-export-csv').addEventListener('click', exportCsvReport);
    document.getElementById('btn-m2-print-report').addEventListener('click', () => window.print());
  }

  function renderFilterItem(type, value, label, count) {
    const active = state.filter.type === type && state.filter.value === value;
    return `
      <div class="outlook-folder-item m2-tree-item ${active ? 'active' : ''}" data-ftype="${escapeHtml(type)}" data-fval="${escapeHtml(value)}" style="padding: 5px 8px; font-size: 12px;">
        <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(label)}</span>
        <span class="badge ${active ? 'badge-primary' : 'badge-default'}" style="font-size: 10px;">${count}</span>
      </div>
    `;
  }

  function renderFilterTreeHtml() {
    return `
      ${renderFilterItem('all', 'all', 'Усі заяви', state.applicants.length)}
      <div style="font-size:10.5px;font-weight:700;color:#858796;margin:10px 0 4px;text-transform:uppercase;">Форма навчання</div>
      ${renderFilterItem('study_form', 'day', 'Денна', countBy((a) => a.study_form === 'day'))}
      ${renderFilterItem('study_form', 'remote', 'Дистанційна', countBy((a) => a.study_form === 'remote'))}
      <div style="font-size:10.5px;font-weight:700;color:#858796;margin:10px 0 4px;text-transform:uppercase;">4-й предмет НМТ</div>
      ${FOURTH_SUBJECTS.map((subj) => renderFilterItem('fourth_subject', subj, subj, countBy((a) => a.fourth_subject === subj))).join('')}
      <div style="font-size:10.5px;font-weight:700;color:#858796;margin:10px 0 4px;text-transform:uppercase;">Пільгова категорія</div>
      ${Object.entries(PRIVILEGE_LABELS).map(([k, lbl]) => renderFilterItem('privilege_type', k, lbl, countBy((a) => a.privilege_type === k))).join('')}
      <div style="font-size:10.5px;font-weight:700;color:#858796;margin:10px 0 4px;text-transform:uppercase;">Гуртожиток</div>
      ${renderFilterItem('needs_dorm', 'true', 'Потребують поселення', countBy((a) => Boolean(a.needs_dorm)))}
      ${renderFilterItem('needs_dorm', 'false', 'Не потребують', countBy((a) => !a.needs_dorm))}
      <div style="font-size:10.5px;font-weight:700;color:#858796;margin:10px 0 4px;text-transform:uppercase;">Статус</div>
      ${renderFilterItem('status', 'new', 'Нові', countBy((a) => a.status === 'new'))}
      ${renderFilterItem('status', 'verified', 'Верифіковані', countBy((a) => a.status === 'verified'))}
      ${renderFilterItem('status', 'enrolled', 'Зараховані', countBy((a) => a.status === 'enrolled'))}
      ${renderFilterItem('status', 'rejected', 'Відхилені', countBy((a) => a.status === 'rejected'))}
    `;
  }

  function bindFilterTreeEvents() {
    document.querySelectorAll('#m2-filter-tree .m2-tree-item').forEach((item) => {
      item.addEventListener('click', () => {
        state.filter.type = item.getAttribute('data-ftype');
        state.filter.value = item.getAttribute('data-fval');
        document.querySelectorAll('#m2-filter-tree .m2-tree-item').forEach((el) => el.classList.remove('active'));
        item.classList.add('active');
        renderTableRows();
      });
    });
  }

  function renderTableRows() {
    const tbody = document.getElementById('m2-applicants-tbody');
    const countEl = document.getElementById('m2-shown-count');
    if (!tbody) return;

    const list = getFilteredApplicants();
    if (countEl) countEl.textContent = `Показано: ${list.length}`;

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає. Натисніть «+ Зареєструвати заяву».</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((a) => {
      const st = STATUS_META[a.status] || STATUS_META.new;
      const checked = state.selectedIds.has(a.id) ? 'checked' : '';
      const hasPriv = a.privilege_type && a.privilege_type !== 'none';
      const privHtml = !hasPriv
        ? '<span style="color:#858796;">Без пільг</span>'
        : a.privilege_verified
          ? `<span style="color:#1CC88A;font-weight:700;">✓ ${escapeHtml(PRIVILEGE_LABELS[a.privilege_type])}</span>`
          : `<span style="color:#E74A3B;font-weight:700;">✕ Очікує скана</span><div style="font-size:10.5px;color:#555;">${escapeHtml(PRIVILEGE_LABELS[a.privilege_type])}</div>`;

      return `
        <tr>
          <td style="text-align:center;"><input type="checkbox" class="m2-row-check" data-id="${escapeHtml(a.id)}" ${checked} /></td>
          <td><strong>${escapeHtml(a.reg_number)}</strong></td>
          <td><div style="font-weight:600;color:#3A3B45;">${escapeHtml(a.full_name)}</div><div style="font-size:10.5px;color:#858796;">РНОКПП: ${escapeHtml(a.rnokpp || '—')}</div></td>
          <td><div>${escapeHtml(a.school_name || '—')}</div><div style="font-size:10.5px;color:#858796;">ЄДЕБО: ${escapeHtml(a.school_edbo_code || '—')}</div></td>
          <td>${escapeHtml(STUDY_FORMS[a.study_form] || a.study_form)}</td>
          <td>${escapeHtml(a.fourth_subject || '—')}</td>
          <td>${privHtml}</td>
          <td style="text-align:center;">${a.needs_dorm ? '<span class="badge badge-warning">Так</span>' : '<span style="color:#858796;">Ні</span>'}</td>
          <td><span class="badge ${st.badge}">${st.label}</span></td>
          <td>
            <div class="action-triggers" style="flex-wrap:wrap;">
              <button type="button" class="btn-flag btn-m2-card" data-id="${escapeHtml(a.id)}">Картка</button>
              <button type="button" class="btn-flag btn-flag-warning btn-m2-verify" data-id="${escapeHtml(a.id)}">Скани</button>
              <button type="button" class="btn-flag btn-m2-enroll" data-id="${escapeHtml(a.id)}" ${a.status === 'enrolled' ? 'disabled' : ''}>${a.status === 'enrolled' ? 'У контингенті' : 'Зарахувати'}</button>
              <button type="button" class="btn-flag btn-m2-edit" data-id="${escapeHtml(a.id)}"><i class="fa-solid fa-pen"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    const refresh = () => renderWorkspace(document.getElementById('module-viewport'));
    tbody.querySelectorAll('.m2-row-check').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        if (e.target.checked) state.selectedIds.add(chk.getAttribute('data-id'));
        else state.selectedIds.delete(chk.getAttribute('data-id'));
      });
    });
    tbody.querySelectorAll('.btn-m2-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const app = state.applicants.find((x) => x.id === btn.getAttribute('data-id'));
        if (app) openPrintCardModal(app);
      });
    });
    tbody.querySelectorAll('.btn-m2-verify').forEach((btn) => {
      btn.addEventListener('click', () => {
        const app = state.applicants.find((x) => x.id === btn.getAttribute('data-id'));
        if (app) openVerificationModal(app, refresh);
      });
    });
    tbody.querySelectorAll('.btn-m2-enroll').forEach((btn) => {
      btn.addEventListener('click', () => {
        const app = state.applicants.find((x) => x.id === btn.getAttribute('data-id'));
        if (app) openEnrollOrderModal([app], refresh);
      });
    });
    tbody.querySelectorAll('.btn-m2-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        const app = state.applicants.find((x) => x.id === btn.getAttribute('data-id'));
        if (app) openApplicantModal(app, refresh);
      });
    });
  }

  function openApplicantModal(existing, onSaved) {
    const a = existing ? { ...existing } : {
      id: null, reg_number: generateRegNumber(), full_name: '', gender: 'M', rnokpp: '', phone: '', email: '',
      school_name: '', school_edbo_code: '', edu_doc_series: '', edu_doc_number: '', study_form: 'day',
      priority_specialty: '', fourth_subject: FOURTH_SUBJECTS[0], privilege_type: 'none',
      privilege_doc_url: '', privilege_verified: false, needs_dorm: false, dorm_app_url: '', status: 'new'
    };

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 780px;">
        <div class="modal-header">
          <h4 class="modal-title">${existing ? `Редагування заяви ${escapeHtml(a.reg_number)}` : 'Реєстрація заяви вступника'}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <form id="m2-app-form">
          <div class="modal-body">
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px; margin-bottom:14px;">
              <div style="grid-column: 1 / span 2;"><label>ПІБ вступника *</label><input id="a-fullname" class="form-control" style="width:100%;" required value="${escapeHtml(a.full_name)}" /></div>
              <div><label>Стать</label><select id="a-gender" class="form-control" style="width:100%;"><option value="M" ${a.gender !== 'F' ? 'selected' : ''}>Чоловіча</option><option value="F" ${a.gender === 'F' ? 'selected' : ''}>Жіноча</option></select></div>
              <div><label>РНОКПП (10 цифр) *</label><input id="a-rnokpp" class="form-control" style="width:100%;" maxlength="10" value="${escapeHtml(a.rnokpp)}" /></div>
              <div><label>Телефон</label><input id="a-phone" class="form-control" style="width:100%;" value="${escapeHtml(a.phone)}" /></div>
              <div><label>Email</label><input id="a-email" type="email" class="form-control" style="width:100%;" value="${escapeHtml(a.email)}" /></div>
              <div style="grid-column: 1 / span 2;"><label>Школа / ліцей</label><input id="a-school" class="form-control" style="width:100%;" value="${escapeHtml(a.school_name)}" /></div>
              <div><label>Код школи в ЄДЕБО</label><input id="a-edbo" class="form-control" style="width:100%;" value="${escapeHtml(a.school_edbo_code)}" /></div>
              <div><label>Форма навчання *</label><select id="a-form" class="form-control" style="width:100%;"><option value="day" ${a.study_form === 'day' ? 'selected' : ''}>Денна</option><option value="remote" ${a.study_form === 'remote' ? 'selected' : ''}>Дистанційна</option></select></div>
              <div><label>4-й предмет НМТ *</label><select id="a-subj4" class="form-control" style="width:100%;">${FOURTH_SUBJECTS.map((s) => `<option value="${escapeHtml(s)}" ${a.fourth_subject === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}</select></div>
              <div><label>Пільгова категорія</label><select id="a-priv" class="form-control" style="width:100%;">${Object.entries(PRIVILEGE_LABELS).map(([k, v]) => `<option value="${k}" ${a.privilege_type === k ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('')}</select></div>
              <label style="display:flex;align-items:center;gap:8px;height:33px;margin:0;cursor:pointer;"><input type="checkbox" id="a-dorm" ${a.needs_dorm ? 'checked' : ''} /><span>Потреба в гуртожитку</span></label>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
            <button type="submit" class="btn btn-success btn-sm"><i class="fa-solid fa-floppy-disk"></i> Зберегти заяву</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#m2-app-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', 'З\'єднання з Supabase не встановлено.');
        return;
      }
      const payload = {
        reg_number: a.reg_number,
        full_name: backdrop.querySelector('#a-fullname').value.trim(),
        gender: backdrop.querySelector('#a-gender').value,
        rnokpp: backdrop.querySelector('#a-rnokpp').value.trim(),
        phone: backdrop.querySelector('#a-phone').value.trim(),
        email: backdrop.querySelector('#a-email').value.trim(),
        school_name: backdrop.querySelector('#a-school').value.trim(),
        school_edbo_code: backdrop.querySelector('#a-edbo').value.trim(),
        study_form: backdrop.querySelector('#a-form').value,
        fourth_subject: backdrop.querySelector('#a-subj4').value,
        privilege_type: backdrop.querySelector('#a-priv').value,
        needs_dorm: backdrop.querySelector('#a-dorm').checked,
        status: a.status || 'new'
      };
      try {
        if (existing && existing.id) {
          const { error } = await window.db.from('applicants').update(payload).eq('id', existing.id);
          if (error) throw error;
        } else {
          const { error } = await window.db.from('applicants').insert(payload);
          if (error) throw error;
        }
        window.UXCore.showToast('success', 'Збережено', `Заяву ${payload.reg_number} збережено в Supabase.`);
        close();
        if (typeof onSaved === 'function') onSaved();
      } catch (err) {
        window.UXCore.showToast('error', 'Помилка збереження', err.message);
      }
    });
  }

  function openPrintCardModal(a) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 740px;">
        <div class="modal-header no-print">
          <h4 class="modal-title">Картка електронної заяви № ${escapeHtml(a.reg_number)}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body" style="font-family:'Times New Roman', serif; color:#000; background:#fff;">
          <h3 style="text-align:center;margin:0 0 12px;">КАРТКА ЕЛЕКТРОННОЇ ЗАЯВИ ВСТУПНИКА</h3>
          <table style="width:100%;border-collapse:collapse;font-size:11pt;">
            <tr><td style="border:1px solid #000;padding:4px 8px;width:36%;"><strong>ПІБ вступника</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.full_name)}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>РНОКПП</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.rnokpp || '—')}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Заклад освіти</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.school_name || '—')} (${escapeHtml(a.school_edbo_code || '—')})</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Форма / 4-й предмет</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(STUDY_FORMS[a.study_form] || a.study_form)} / ${escapeHtml(a.fourth_subject)}</td></tr>
          </table>
        </div>
        <div class="modal-footer no-print">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Закрити</button>
          <button type="button" class="btn btn-primary btn-sm" onclick="window.print()">Друк</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    backdrop.querySelector('.modal-close').addEventListener('click', () => backdrop.remove());
    backdrop.querySelector('.modal-cancel').addEventListener('click', () => backdrop.remove());
  }

  function openVerificationModal(a, onUpdated) {
    const hasPriv = a.privilege_type && a.privilege_type !== 'none';
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 640px;">
        <div class="modal-header">
          <h4 class="modal-title">Перевірка сканів: ${escapeHtml(a.full_name)}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <p><strong>Пільгова категорія:</strong> ${escapeHtml(PRIVILEGE_LABELS[a.privilege_type] || 'Без пільг')}</p>
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">
            <i class="fa-solid fa-upload"></i> Завантажити скан пільги
            <input type="file" id="v-priv-file" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" />
          </label>
          <div id="v-priv-status" style="margin-top:10px;font-size:12px;color:#555;">
            ${a.privilege_doc_url ? '✓ Файл завантажено' : 'Скан-копію ще не завантажено.'}
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Закрити</button>
          <button type="button" class="btn btn-success btn-sm" id="btn-v-confirm" ${hasPriv && !a.privilege_doc_url ? 'disabled' : ''}>Підтвердити пільгу</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#v-priv-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file || !window.db || !window.db.storage) return;
      const ext = file.name.split('.').pop();
      const path = `privileges/${a.id}_${Date.now()}.${ext}`;
      const { error } = await window.db.storage.from('dteu-docs').upload(path, file, { upsert: true });
      if (error) {
        window.UXCore.showToast('error', 'Помилка завантаження', error.message);
        return;
      }
      const { data: pub } = window.db.storage.from('dteu-docs').getPublicUrl(path);
      a.privilege_doc_url = pub.publicUrl;
      await window.db.from('applicants').update({ privilege_doc_url: pub.publicUrl }).eq('id', a.id);
      backdrop.querySelector('#v-priv-status').textContent = '✓ Файл завантажено';
      backdrop.querySelector('#btn-v-confirm').disabled = false;
    });

    backdrop.querySelector('#btn-v-confirm').addEventListener('click', async () => {
      if (!window.db) return;
      const nextStatus = a.status === 'new' ? 'verified' : a.status;
      await window.db.from('applicants').update({ privilege_verified: true, status: nextStatus }).eq('id', a.id);
      window.UXCore.showToast('success', 'Верифіковано', 'Статус пільги підтверджено.');
      close();
      if (typeof onUpdated === 'function') onUpdated();
    });
  }

  function openEnrollOrderModal(applicantsList, onDone) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog modal-sm">
        <div class="modal-header"><h4 class="modal-title">Наказ про зарахування (${applicantsList.length})</h4><button type="button" class="modal-close">&times;</button></div>
        <div class="modal-body">
          <div style="margin-bottom:10px;"><label>Номер наказу *</label><input id="enr-order-no" class="form-control" style="width:100%;" /></div>
          <div><label>Дата наказу *</label><input id="enr-order-date" type="date" class="form-control" style="width:100%;" value="${new Date().toISOString().slice(0, 10)}" /></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
          <button type="button" class="btn btn-success btn-sm" id="btn-enr-confirm">Зарахувати</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#btn-enr-confirm').addEventListener('click', async () => {
      if (!window.db) return;
      const orderNo = backdrop.querySelector('#enr-order-no').value.trim();
      const orderDate = backdrop.querySelector('#enr-order-date').value;
      if (!orderNo || !window.UXCore.validateDateNotFuture(orderDate)) {
        window.UXCore.showToast('error', 'Помилка', 'Перевірте номер та дату наказу.');
        return;
      }
      for (const a of applicantsList) {
        await window.db.from('applicants').update({ status: 'enrolled', order_no: orderNo, order_date: orderDate }).eq('id', a.id);
      }
      window.UXCore.showToast('success', 'Трансфер виконано', `Зараховано ${applicantsList.length} вступників.`);
      close();
      if (typeof onDone === 'function') onDone();
    });
  }

  function exportCsvReport() {
    const rows = getFilteredApplicants();
    const lines = [
      'Реєстр. №;ПІБ;РНОКПП;Школа;Код ЄДЕБО;Форма;4-й предмет;Статус',
      ...rows.map((a) => `"${a.reg_number}";"${a.full_name}";"${a.rnokpp}";"${a.school_name}";"${a.school_edbo_code}";"${STUDY_FORMS[a.study_form] || a.study_form}";"${a.fourth_subject}";"${a.status}"`)
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
    a.download = `vstup_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return {
    renderApplications,
    renderPrivileges,
    renderTransfer
  };
})();
