/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 2: Приймальна комісія та первинний облік
 * Крок 4: Модуль 2.1 (База заяв та Картка заяви),
 *         Модуль 2.2 (Верифікація пільг та гуртожитку),
 *         Модуль 2.3 (Звітність та трансфер у контингент)
 * ============================================================================
 */

window.M2Admissions = (function () {
  'use strict';

  /* ------------------------------------------------------------------------
   * Довідники та локальний стан
   * ------------------------------------------------------------------------ */
  const STUDY_FORMS = {
    day: 'Денна',
    remote: 'Дистанційна'
  };

  const FOURTH_SUBJECTS = [
    'Іноземна мова',
    'Біологія',
    'Географія',
    'Фізика',
    'Хімія',
    'Українська література'
  ];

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
    filter: {
      type: 'all', // 'all' | 'study_form' | 'fourth_subject' | 'privilege_type' | 'needs_dorm' | 'status'
      value: 'all'
    },
    searchQuery: '',
    currentMode: 'm2-1' // 'm2-1' | 'm2-2' | 'm2-3'
  };

  /* ------------------------------------------------------------------------
   * Допоміжні функції
   * ------------------------------------------------------------------------ */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateUA(isoDate) {
    if (!isoDate) return '—';
    const d = String(isoDate).slice(0, 10).split('-');
    if (d.length !== 3) return isoDate;
    return `${d[2]}.${d[1]}.${d[0]}`;
  }

  function generateRegNumber() {
    const num = String(Math.floor(1000 + Math.random() * 8999));
    return `ЗВ-2027-${num}`;
  }

  function getDemoApplicants() {
    return [
      {
        id: 'app-1',
        reg_number: 'ЗВ-2027-0101',
        full_name: 'Бондар Артем Віталійович',
        gender: 'M',
        rnokpp: '3951204831',
        phone: '+380671234501',
        email: 'a.bondar@gmail.com',
        school_name: 'Ліцей № 12 м. Кам’янське',
        school_edbo_code: '48291',
        edu_doc_series: 'ЕА',
        edu_doc_number: '99123456',
        study_form: 'day',
        priority_specialty: '073 Менеджмент',
        fourth_subject: 'Іноземна мова',
        privilege_type: 'veteran_2022',
        privilege_doc_url: 'https://example.com/demo-privilege.pdf',
        privilege_verified: true,
        needs_dorm: true,
        dorm_app_url: 'https://example.com/demo-dorm.pdf',
        status: 'verified',
        order_no: '',
        order_date: '',
        created_at: '2026-12-10'
      },
      {
        id: 'app-2',
        reg_number: 'ЗВ-2027-0102',
        full_name: 'Мельник Софія Ігорівна',
        gender: 'F',
        rnokpp: '4012398452',
        phone: '+380501234502',
        email: 's.melnyk@gmail.com',
        school_name: 'Гімназія № 5 м. Київ',
        school_edbo_code: '31044',
        edu_doc_series: 'ЕА',
        edu_doc_number: '88234567',
        study_form: 'day',
        priority_specialty: '075 Маркетинг',
        fourth_subject: 'Географія',
        privilege_type: 'idp',
        privilege_doc_url: '',
        privilege_verified: false,
        needs_dorm: true,
        dorm_app_url: '',
        status: 'new',
        order_no: '',
        order_date: '',
        created_at: '2026-12-12'
      },
      {
        id: 'app-3',
        reg_number: 'ЗВ-2027-0103',
        full_name: 'Ткаченко Максим Олегович',
        gender: 'M',
        rnokpp: '3988712345',
        phone: '+380931234503',
        email: 'm.tkachenko@gmail.com',
        school_name: 'Опорний ліцей м. Полтава',
        school_edbo_code: '55102',
        edu_doc_series: 'Довідка',
        edu_doc_number: '№ 14/2026',
        study_form: 'remote',
        priority_specialty: '121 Інженерія програмного забезпечення',
        fourth_subject: 'Фізика',
        privilege_type: 'none',
        privilege_doc_url: '',
        privilege_verified: false,
        needs_dorm: false,
        dorm_app_url: '',
        status: 'enrolled',
        order_no: '№ 12-с/ПВ',
        order_date: '2026-12-15',
        created_at: '2026-12-08'
      }
    ];
  }

  async function loadApplicants() {
    if (window.db) {
      try {
        const { data, error } = await window.db
          .from('applicants')
          .select('*')
          .order('created_at', { ascending: false });
        if (!error && Array.isArray(data) && data.length > 0) {
          state.applicants = data;
          return;
        }
      } catch (err) {
        console.warn('[M2] Помилка завантаження applicants із Supabase:', err);
      }
    }
    if (state.applicants.length === 0) {
      state.applicants = getDemoApplicants();
    }
  }

  function getFilteredApplicants() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.applicants.filter((a) => {
      // Деревоподібний фільтр
      if (state.filter.type === 'study_form' && a.study_form !== state.filter.value) return false;
      if (state.filter.type === 'fourth_subject' && a.fourth_subject !== state.filter.value) return false;
      if (state.filter.type === 'privilege_type' && a.privilege_type !== state.filter.value) return false;
      if (state.filter.type === 'needs_dorm' && String(Boolean(a.needs_dorm)) !== state.filter.value) return false;
      if (state.filter.type === 'status' && a.status !== state.filter.value) return false;

      // Текстовий пошук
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

  /* ------------------------------------------------------------------------
   * Точки входу роутера (m2-1, m2-2, m2-3)
   * ------------------------------------------------------------------------ */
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

  /* ------------------------------------------------------------------------
   * Головний рендер робочої області (25% / 75%)
   * ------------------------------------------------------------------------ */
  async function renderWorkspace(container) {
    if (!container) return;
    await loadApplicants();

    const total = state.applicants.length;
    const dayCount = countBy((a) => a.study_form === 'day');
    const remoteCount = countBy((a) => a.study_form === 'remote');
    const privCount = countBy((a) => a.privilege_type && a.privilege_type !== 'none');
    const dormCount = countBy((a) => Boolean(a.needs_dorm));

    container.innerHTML = `
      <!-- Аналітичний блок (Модуль 2.3): 4 компактні інфо-картки -->
      <div class="kpi-grid" style="margin-bottom: 14px;">
        <div class="kpi-card kpi-sidebar">
          <div>
            <div class="kpi-value">${total}</div>
            <div class="kpi-label">Усього заяв (до 15.01.2027)</div>
          </div>
          <div class="kpi-icon"><i class="fa-solid fa-file-lines"></i></div>
        </div>
        <div class="kpi-card">
          <div>
            <div class="kpi-value">${dayCount} / ${remoteCount}</div>
            <div class="kpi-label">Денна / Дистанційна форма</div>
          </div>
          <div class="kpi-icon"><i class="fa-solid fa-users-rectangle"></i></div>
        </div>
        <div class="kpi-card kpi-success">
          <div>
            <div class="kpi-value">${privCount}</div>
            <div class="kpi-label">Пільговики (потенц. грант)</div>
          </div>
          <div class="kpi-icon"><i class="fa-solid fa-shield-halved"></i></div>
        </div>
        <div class="kpi-card kpi-warning">
          <div>
            <div class="kpi-value">${dormCount}</div>
            <div class="kpi-label">Потребують гуртожитку</div>
          </div>
          <div class="kpi-icon"><i class="fa-solid fa-building"></i></div>
        </div>
      </div>

      <!-- Двоколонкова сітка: 25% деревоподібний фільтр / 75% реєстр заяв -->
      <div class="master-detail-grid ratio-25-75">
        <!-- ЛІВА ПАНЕЛЬ (25%): Деревоподібний фільтр -->
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-filter"></i> Фільтр вступників</h3>
          </div>
          <div class="box-body" style="padding: 10px;" id="m2-filter-tree">
            ${renderFilterTreeHtml()}
          </div>
        </div>

        <!-- ПРАВА ПАНЕЛЬ (75%): Toolbar + Таблиця заяв -->
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title">
              <i class="fa-solid fa-list-check"></i>
              ${state.currentMode === 'm2-2'
                ? 'Верифікація пільг та гуртожитку (Модуль 2.2)'
                : state.currentMode === 'm2-3'
                  ? 'Звітність та трансфер у контингент (Модуль 2.3)'
                  : 'Реєстр електронних заяв до 15.01.2027 (Модуль 2.1)'}
            </h3>
            <span class="badge badge-primary" id="m2-shown-count">Показано: 0</span>
          </div>

          <div class="box-body" style="padding: 10px;">
            <!-- Toolbar -->
            <div class="toolbar" style="margin-bottom: 10px; padding: 8px 10px;">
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
                <i class="fa-solid fa-people-arrows"></i> Масовий трансфер у контингент
              </button>

              <button type="button" class="btn btn-default btn-sm" id="btn-m2-export-csv">
                <i class="fa-solid fa-file-csv"></i> CSV
              </button>
              <button type="button" class="btn btn-default btn-sm" id="btn-m2-print-report">
                <i class="fa-solid fa-print"></i> Друк
              </button>
            </div>

            <!-- Таблиця заяв -->
            <div class="table-responsive">
              <table class="table table-bordered" id="m2-applicants-table" style="font-size: 12px;">
                <thead>
                  <tr>
                    <th style="width: 30px; text-align: center;">
                      <input type="checkbox" id="m2-check-all" title="Вибрати всі" />
                    </th>
                    <th>Реєстр. №</th>
                    <th>ПІБ вступника</th>
                    <th>Школа / ЄДЕБО</th>
                    <th>Форма</th>
                    <th>4-й предмет</th>
                    <th>Пільга (скан)</th>
                    <th style="text-align: center;">Гуртож.</th>
                    <th>Статус</th>
                    <th style="min-width: 205px;">Дії</th>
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

    // Події Toolbar
    document.getElementById('btn-m2-add').addEventListener('click', () => {
      openApplicantModal(null, () => renderWorkspace(container));
    });

    document.getElementById('m2-search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderTableRows();
    });

    document.getElementById('m2-check-all').addEventListener('change', (e) => {
      const rows = getFilteredApplicants();
      if (e.target.checked) {
        rows.forEach((r) => state.selectedIds.add(r.id));
      } else {
        rows.forEach((r) => state.selectedIds.delete(r.id));
      }
      renderTableRows();
    });

    document.getElementById('btn-m2-bulk-enroll').addEventListener('click', () => {
      const ids = Array.from(state.selectedIds);
      if (ids.length === 0) {
        window.UXCore.showToast('warning', 'Нічого не вибрано', 'Позначте чекбоксами вступників для зарахування.');
        return;
      }
      const list = state.applicants.filter((a) => ids.includes(a.id));
      openEnrollOrderModal(list, () => renderWorkspace(container));
    });

    document.getElementById('btn-m2-export-csv').addEventListener('click', exportCsvReport);
    document.getElementById('btn-m2-print-report').addEventListener('click', () => window.print());
  }

  /* ------------------------------------------------------------------------
   * Деревоподібний фільтр (25% ліва панель)
   * ------------------------------------------------------------------------ */
  function renderFilterItem(type, value, label, count) {
    const active = state.filter.type === type && state.filter.value === value;
    return `
      <div
        class="outlook-folder-item m2-tree-item ${active ? 'active' : ''}"
        data-ftype="${escapeHtml(type)}"
        data-fval="${escapeHtml(value)}"
        style="padding: 5px 8px; font-size: 12px;"
      >
        <span style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(label)}</span>
        <span class="badge ${active ? 'badge-primary' : 'badge-default'}" style="font-size: 10px;">${count}</span>
      </div>
    `;
  }

  function renderFilterTreeHtml() {
    return `
      ${renderFilterItem('all', 'all', 'Усі заяви кампанії (до 15.01.2027)', state.applicants.length)}

      <div style="font-size:11px;font-weight:700;color:#666;margin:10px 0 4px;text-transform:uppercase;">Форма навчання</div>
      ${renderFilterItem('study_form', 'day', 'Денна форма (day)', countBy((a) => a.study_form === 'day'))}
      ${renderFilterItem('study_form', 'remote', 'Дистанційна форма (remote)', countBy((a) => a.study_form === 'remote'))}

      <div style="font-size:11px;font-weight:700;color:#666;margin:10px 0 4px;text-transform:uppercase;">4-й предмет НМТ</div>
      ${FOURTH_SUBJECTS.map((subj) =>
        renderFilterItem('fourth_subject', subj, subj, countBy((a) => a.fourth_subject === subj))
      ).join('')}

      <div style="font-size:11px;font-weight:700;color:#666;margin:10px 0 4px;text-transform:uppercase;">Пільгова категорія</div>
      ${Object.entries(PRIVILEGE_LABELS).map(([k, lbl]) =>
        renderFilterItem('privilege_type', k, lbl, countBy((a) => a.privilege_type === k))
      ).join('')}

      <div style="font-size:11px;font-weight:700;color:#666;margin:10px 0 4px;text-transform:uppercase;">Гуртожиток</div>
      ${renderFilterItem('needs_dorm', 'true', 'Потребують поселення', countBy((a) => Boolean(a.needs_dorm)))}
      ${renderFilterItem('needs_dorm', 'false', 'Не потребують', countBy((a) => !a.needs_dorm))}

      <div style="font-size:11px;font-weight:700;color:#666;margin:10px 0 4px;text-transform:uppercase;">Статус обробки</div>
      ${renderFilterItem('status', 'new', 'Нові (new)', countBy((a) => a.status === 'new'))}
      ${renderFilterItem('status', 'verified', 'Верифіковані (verified)', countBy((a) => a.status === 'verified'))}
      ${renderFilterItem('status', 'enrolled', 'Зараховані (enrolled)', countBy((a) => a.status === 'enrolled'))}
      ${renderFilterItem('status', 'rejected', 'Відхилені (rejected)', countBy((a) => a.status === 'rejected'))}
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

  /* ------------------------------------------------------------------------
   * Рендер рядків таблиці заяв
   * ------------------------------------------------------------------------ */
  function renderTableRows() {
    const tbody = document.getElementById('m2-applicants-tbody');
    const countEl = document.getElementById('m2-shown-count');
    if (!tbody) return;

    const list = getFilteredApplicants();
    if (countEl) countEl.textContent = `Показано: ${list.length}`;

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:#777;padding:18px;">За обраним фільтром заяв не знайдено.</td></tr>';
      return;
    }

    tbody.innerHTML = list
      .map((a) => {
        const st = STATUS_META[a.status] || STATUS_META.new;
        const checked = state.selectedIds.has(a.id) ? 'checked' : '';
        const hasPriv = a.privilege_type && a.privilege_type !== 'none';
        const privHtml = !hasPriv
          ? '<span style="color:#888;">Без пільг</span>'
          : a.privilege_verified
            ? `<span style="color:#00A65A;font-weight:700;">✓ ${escapeHtml(PRIVILEGE_LABELS[a.privilege_type])}</span>`
            : `<span style="color:#DD4B39;font-weight:700;">✕ Очікує скана</span><div style="font-size:10.5px;color:#555;">${escapeHtml(PRIVILEGE_LABELS[a.privilege_type])}</div>`;

        return `
          <tr>
            <td style="text-align:center;">
              <input type="checkbox" class="m2-row-check" data-id="${escapeHtml(a.id)}" ${checked} />
            </td>
            <td><strong>${escapeHtml(a.reg_number)}</strong></td>
            <td>
              <div style="font-weight:600;color:#2C3E50;">${escapeHtml(a.full_name)}</div>
              <div style="font-size:10.5px;color:#666;">РНОКПП: ${escapeHtml(a.rnokpp || '—')}</div>
            </td>
            <td>
              <div>${escapeHtml(a.school_name || '—')}</div>
              <div style="font-size:10.5px;color:#666;">ЄДЕБО: ${escapeHtml(a.school_edbo_code || '—')}</div>
            </td>
            <td>${escapeHtml(STUDY_FORMS[a.study_form] || a.study_form)}</td>
            <td>${escapeHtml(a.fourth_subject || '—')}</td>
            <td>${privHtml}</td>
            <td style="text-align:center;">${a.needs_dorm ? '<span class="badge badge-warning">Так</span>' : '<span style="color:#888;">Ні</span>'}</td>
            <td>
              <span class="badge ${st.badge}">${st.label}</span>
              ${a.order_no ? `<div style="font-size:10px;color:#555;margin-top:2px;">${escapeHtml(a.order_no)}</div>` : ''}
            </td>
            <td>
              <div class="action-triggers" style="flex-wrap:wrap;">
                <button type="button" class="btn-flag btn-m2-card" data-id="${escapeHtml(a.id)}" title="Картка електронної заяви (ДСТУ)">Картка заяви</button>
                <button type="button" class="btn-flag btn-flag-warning btn-m2-verify" data-id="${escapeHtml(a.id)}" title="Перевірка сканів пільг та гуртожитку">Перевірка сканів</button>
                <button type="button" class="btn-flag btn-m2-enroll" data-id="${escapeHtml(a.id)}" style="color:#007A43;border-color:#A5D6A7;background:#E8F5E9;" ${a.status === 'enrolled' ? 'disabled' : ''}>
                  ${a.status === 'enrolled' ? 'У контингенті' : 'Зарахувати'}
                </button>
                <button type="button" class="btn-flag btn-m2-edit" data-id="${escapeHtml(a.id)}" title="Редагувати заяву"><i class="fa-solid fa-pen"></i></button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const refresh = () => renderWorkspace(document.getElementById('module-viewport'));

    tbody.querySelectorAll('.m2-row-check').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const id = chk.getAttribute('data-id');
        if (e.target.checked) state.selectedIds.add(id);
        else state.selectedIds.delete(id);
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

  /* ------------------------------------------------------------------------
   * Модальне вікно 2.1: Реєстрація / Редагування заяви вступника 0 курсу
   * ------------------------------------------------------------------------ */
  function openApplicantModal(existing, onSaved) {
    const a = existing
      ? { ...existing }
      : {
          id: null,
          reg_number: generateRegNumber(),
          full_name: '',
          gender: 'M',
          rnokpp: '',
          phone: '',
          email: '',
          school_name: '',
          school_edbo_code: '',
          edu_doc_series: '',
          edu_doc_number: '',
          study_form: 'day',
          priority_specialty: '073 Менеджмент',
          fourth_subject: FOURTH_SUBJECTS[0],
          privilege_type: 'none',
          privilege_doc_url: '',
          privilege_verified: false,
          needs_dorm: false,
          dorm_app_url: '',
          status: 'new'
        };

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 780px;">
        <div class="modal-header">
          <h4 class="modal-title">${existing ? `Редагування заяви ${escapeHtml(a.reg_number)}` : 'Реєстрація заяви вступника 0 курсу'}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <form id="m2-app-form">
          <div class="modal-body">
            <!-- Блок 1 -->
            <div style="font-weight:700;color:#2C3E50;margin-bottom:8px;">Блок 1. Особові та освітні дані</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px; margin-bottom:14px;">
              <div style="grid-column: 1 / span 2;">
                <label>ПІБ вступника (повністю) *</label>
                <input id="a-fullname" class="form-control" style="width:100%;" required value="${escapeHtml(a.full_name)}" />
              </div>
              <div>
                <label>Стать (для аватарки)</label>
                <select id="a-gender" class="form-control" style="width:100%;">
                  <option value="M" ${a.gender !== 'F' ? 'selected' : ''}>Чоловіча (M)</option>
                  <option value="F" ${a.gender === 'F' ? 'selected' : ''}>Жіноча (F)</option>
                </select>
              </div>
              <div>
                <label>РНОКПП (10 цифр) *</label>
                <input id="a-rnokpp" class="form-control" style="width:100%;" maxlength="10" value="${escapeHtml(a.rnokpp)}" />
              </div>
              <div>
                <label>Телефон</label>
                <input id="a-phone" class="form-control" style="width:100%;" value="${escapeHtml(a.phone)}" />
              </div>
              <div>
                <label>Email</label>
                <input id="a-email" type="email" class="form-control" style="width:100%;" value="${escapeHtml(a.email)}" />
              </div>
              <div style="grid-column: 1 / span 2;">
                <label>Повна назва школи / ліцею</label>
                <input id="a-school" class="form-control" style="width:100%;" value="${escapeHtml(a.school_name)}" />
              </div>
              <div>
                <label>Код школи в ЄДЕБО</label>
                <input id="a-edbo" class="form-control" style="width:100%;" value="${escapeHtml(a.school_edbo_code)}" />
              </div>
              <div>
                <label>Серія док. про освіту</label>
                <input id="a-doc-ser" class="form-control" style="width:100%;" value="${escapeHtml(a.edu_doc_series)}" placeholder="ЕА / Довідка" />
              </div>
              <div>
                <label>Номер док. про освіту</label>
                <input id="a-doc-no" class="form-control" style="width:100%;" value="${escapeHtml(a.edu_doc_number)}" />
              </div>
            </div>

            <!-- Блок 2 -->
            <div style="font-weight:700;color:#2C3E50;margin-bottom:8px;">Блок 2. Параметри підготовки</div>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px; margin-bottom:14px;">
              <div>
                <label>Форма навчання *</label>
                <select id="a-form" class="form-control" style="width:100%;">
                  <option value="day" ${a.study_form === 'day' ? 'selected' : ''}>Денна (day)</option>
                  <option value="remote" ${a.study_form === 'remote' ? 'selected' : ''}>Дистанційна (remote)</option>
                </select>
              </div>
              <div>
                <label>Пріоритетна спеціальність ДТЕУ</label>
                <input id="a-spec" class="form-control" style="width:100%;" value="${escapeHtml(a.priority_specialty)}" />
              </div>
              <div>
                <label>4-й вибірковий предмет НМТ *</label>
                <select id="a-subj4" class="form-control" style="width:100%;">
                  ${FOURTH_SUBJECTS.map((s) => `<option value="${escapeHtml(s)}" ${a.fourth_subject === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
                </select>
              </div>
              <div style="grid-column: 1 / -1; background:#F4F6F9; border:1px solid #D2D6DE; padding:6px 10px; border-radius:3px; font-size:12px;">
                <strong>3 обов’язкові предмети (зафіксовано):</strong> Українська мова, Математика, Історія України.
              </div>
            </div>

            <!-- Блок 3 -->
            <div style="font-weight:700;color:#2C3E50;margin-bottom:8px;">Блок 3. Пільгова категорія та гуртожиток</div>
            <div style="display:grid; grid-template-columns: 2fr 1fr; gap:12px; align-items:end;">
              <div>
                <label>Пільгова категорія</label>
                <select id="a-priv" class="form-control" style="width:100%;">
                  ${Object.entries(PRIVILEGE_LABELS).map(([k, v]) => `<option value="${k}" ${a.privilege_type === k ? 'selected' : ''}>${escapeHtml(v)}</option>`).join('')}
                </select>
              </div>
              <label style="display:flex;align-items:center;gap:8px;height:33px;margin:0;cursor:pointer;">
                <input type="checkbox" id="a-dorm" ${a.needs_dorm ? 'checked' : ''} />
                <span>Потреба в гуртожитку</span>
              </label>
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
      const fullName = backdrop.querySelector('#a-fullname').value.trim();
      const rnokpp = backdrop.querySelector('#a-rnokpp').value.trim();
      if (!fullName) {
        window.UXCore.showToast('error', 'Помилка валідації', 'Вкажіть ПІБ вступника.');
        return;
      }
      if (rnokpp && !/^\d{10}$/.test(rnokpp)) {
        window.UXCore.showToast('error', 'Помилка валідації', 'РНОКПП має містити рівно 10 цифр.');
        return;
      }

      const updated = {
        ...a,
        full_name: fullName,
        gender: backdrop.querySelector('#a-gender').value,
        rnokpp,
        phone: backdrop.querySelector('#a-phone').value.trim(),
        email: backdrop.querySelector('#a-email').value.trim(),
        school_name: backdrop.querySelector('#a-school').value.trim(),
        school_edbo_code: backdrop.querySelector('#a-edbo').value.trim(),
        edu_doc_series: backdrop.querySelector('#a-doc-ser').value.trim(),
        edu_doc_number: backdrop.querySelector('#a-doc-no').value.trim(),
        study_form: backdrop.querySelector('#a-form').value,
        priority_specialty: backdrop.querySelector('#a-spec').value.trim(),
        fourth_subject: backdrop.querySelector('#a-subj4').value,
        privilege_type: backdrop.querySelector('#a-priv').value,
        needs_dorm: backdrop.querySelector('#a-dorm').checked
      };

      if (window.db) {
        try {
          if (existing && existing.id) {
            const { error } = await window.db.from('applicants').update(updated).eq('id', existing.id);
            if (error) throw error;
          } else {
            delete updated.id;
            const { data, error } = await window.db.from('applicants').insert(updated).select().single();
            if (error) throw error;
            updated.id = data.id;
          }
          window.UXCore.showToast('success', 'Збережено в Supabase', `Заяву ${updated.reg_number} збережено.`);
        } catch (err) {
          window.UXCore.showToast('warning', 'Збережено локально', err.message);
        }
      } else {
        if (!updated.id) updated.id = 'app-' + Date.now();
        window.UXCore.showToast('success', 'Заяву збережено', `${updated.reg_number} — ${updated.full_name}`);
      }

      if (existing) {
        const idx = state.applicants.findIndex((x) => x.id === existing.id);
        if (idx >= 0) state.applicants[idx] = updated;
      } else {
        state.applicants.unshift(updated);
      }

      close();
      if (typeof onSaved === 'function') onSaved();
    });
  }

  /* ------------------------------------------------------------------------
   * Друкована «Картка електронної заяви» (ДСТУ 4163:2020 + CODE128)
   * ------------------------------------------------------------------------ */
  function openPrintCardModal(a) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 760px;">
        <div class="modal-header no-print">
          <h4 class="modal-title">Картка електронної заяви № ${escapeHtml(a.reg_number)}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body" id="print-app-card" style="font-family:'Times New Roman', serif; color:#000; background:#fff;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #000; padding-bottom:8px; margin-bottom:12px;">
            <div>
              <div style="font-weight:bold; font-size:13pt;">ДЕРЖАВНИЙ ТОРГОВЕЛЬНО-ЕКОНОМІЧНИЙ УНІВЕРСИТЕТ</div>
              <div style="font-size:11pt;">Підготовче відділення (нульовий курс) — Приймальна комісія</div>
            </div>
            <div style="text-align:right;">
              <svg id="app-card-barcode" style="height:40px;"></svg>
              <div style="font-size:9pt;font-family:monospace;">${escapeHtml(a.reg_number)}</div>
            </div>
          </div>

          <h3 style="text-align:center;margin:8px 0 12px;font-size:13pt;">КАРТКА ЕЛЕКТРОННОЇ ЗАЯВИ ВСТУПНИКА</h3>

          <table style="width:100%;border-collapse:collapse;font-size:11pt;">
            <tr><td style="border:1px solid #000;padding:4px 8px;width:36%;"><strong>ПІБ вступника</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.full_name)}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>РНОКПП / Стать</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.rnokpp || '—')} / ${a.gender === 'F' ? 'Жіноча' : 'Чоловіча'}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Контакти</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.phone || '—')} | ${escapeHtml(a.email || '—')}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Заклад освіти (код ЄДЕБО)</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.school_name || '—')} (${escapeHtml(a.school_edbo_code || '—')})</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Документ про освіту</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(a.edu_doc_series || '')} ${escapeHtml(a.edu_doc_number || '—')}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Форма навчання</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(STUDY_FORMS[a.study_form] || a.study_form)}</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Перелік предметів (4 шт.)</strong></td><td style="border:1px solid #000;padding:4px 8px;">1. Українська мова, 2. Математика, 3. Історія України, 4. <strong>${escapeHtml(a.fourth_subject)}</strong></td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Пільгова категорія</strong></td><td style="border:1px solid #000;padding:4px 8px;">${escapeHtml(PRIVILEGE_LABELS[a.privilege_type] || 'Без пільг')} (${a.privilege_verified ? 'Верифіковано' : 'Не верифіковано'})</td></tr>
            <tr><td style="border:1px solid #000;padding:4px 8px;"><strong>Потреба в гуртожитку</strong></td><td style="border:1px solid #000;padding:4px 8px;">${a.needs_dorm ? 'Так' : 'Ні'}</td></tr>
          </table>

          <div style="display:flex; justify-content:space-between; margin-top:26px; font-size:10.5pt;">
            <div>Підпис вступника: ___________________</div>
            <div>Відповідальний секретар: ___________________</div>
          </div>
        </div>
        <div class="modal-footer no-print">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Закрити</button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-print-app-card">
            <i class="fa-solid fa-print"></i> Друк / Зберегти PDF
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    if (window.JsBarcode) {
      try {
        window.JsBarcode('#app-card-barcode', String(a.reg_number), {
          format: 'CODE128',
          displayValue: false,
          margin: 0,
          width: 1.5,
          height: 36
        });
      } catch (err) {
        console.warn('[M2] JsBarcode:', err);
      }
    }

    backdrop.querySelector('#btn-print-app-card').addEventListener('click', () => window.print());
  }

  /* ------------------------------------------------------------------------
   * Модальне вікно 2.2: Верифікація сканів пільг та гуртожитку (Gatekeeping)
   * ------------------------------------------------------------------------ */
  function openVerificationModal(a, onUpdated) {
    const hasPriv = a.privilege_type && a.privilege_type !== 'none';

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width: 720px;">
        <div class="modal-header">
          <h4 class="modal-title">Електронне досьє документів: ${escapeHtml(a.full_name)}</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div style="margin-bottom: 12px;">
            <strong>Пільгова категорія:</strong> ${escapeHtml(PRIVILEGE_LABELS[a.privilege_type] || 'Без пільг')}
          </div>

          <!-- Блок 1: Скан-копія пільгового документа -->
          <div class="box box-primary" style="margin-bottom: 12px;">
            <div class="box-header">
              <h5 class="box-title">Скан-копія пільгового документа (dteu-docs/privileges/)</h5>
              <label class="btn btn-primary btn-sm" style="cursor:pointer; margin:0;">
                <i class="fa-solid fa-upload"></i> Завантажити скан
                <input type="file" id="v-priv-file" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" />
              </label>
            </div>
            <div class="box-body" id="v-priv-preview">
              ${renderDocPreview(a.privilege_doc_url, 'Скан-копію пільгового документа ще не завантажено.')}
            </div>
          </div>

          <!-- Блок 2: Заява на поселення в гуртожиток -->
          ${a.needs_dorm ? `
            <div class="box box-warning" style="margin-bottom: 12px;">
              <div class="box-header">
                <h5 class="box-title">Заява на поселення в гуртожиток (dteu-docs/dormitory/)</h5>
                <label class="btn btn-warning btn-sm" style="cursor:pointer; margin:0;">
                  <i class="fa-solid fa-upload"></i> Завантажити заяву
                  <input type="file" id="v-dorm-file" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" />
                </label>
              </div>
              <div class="box-body" id="v-dorm-preview">
                ${renderDocPreview(a.dorm_app_url, 'Заяву на гуртожиток ще не завантажено.')}
              </div>
            </div>
          ` : ''}

          <!-- Суворий Gatekeeping -->
          <div id="v-gate-wrap" style="padding:10px; background:#F9FAFB; border:1px solid #D2D6DE; border-radius:3px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
            <span style="font-size:12px; color:#555;">
              ${hasPriv
                ? 'Підтвердження пільги можливе лише після завантаження скан-копії документа.'
                : 'Пільга відсутня — додаткова перевірка скана не потрібна.'}
            </span>
            <button
              type="button"
              class="btn btn-success btn-sm"
              id="btn-v-confirm-priv"
              ${hasPriv && !a.privilege_doc_url ? 'disabled style="background:#EEEEEE;border-color:#CCCCCC;color:#777777;"' : ''}
            >
              <i class="fa-solid fa-check-double"></i> Підтвердити пільгу (Верифіковано)
            </button>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Закрити</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    const confirmBtn = backdrop.querySelector('#btn-v-confirm-priv');

    const updateGateState = () => {
      const unlocked = !hasPriv || Boolean(a.privilege_doc_url);
      confirmBtn.disabled = !unlocked;
      if (unlocked) {
        confirmBtn.style.background = '';
        confirmBtn.style.borderColor = '';
        confirmBtn.style.color = '';
      } else {
        confirmBtn.style.background = '#EEEEEE';
        confirmBtn.style.borderColor = '#CCCCCC';
        confirmBtn.style.color = '#777777';
      }
    };

    backdrop.querySelector('#v-priv-file').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const url = await uploadDocToStorage(file, 'privileges', a.id);
      if (url) {
        a.privilege_doc_url = url;
        backdrop.querySelector('#v-priv-preview').innerHTML = renderDocPreview(url, '');
        updateGateState();
        if (window.db) {
          await window.db.from('applicants').update({ privilege_doc_url: url }).eq('id', a.id);
        }
      }
    });

    const dormInput = backdrop.querySelector('#v-dorm-file');
    if (dormInput) {
      dormInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const url = await uploadDocToStorage(file, 'dormitory', a.id);
        if (url) {
          a.dorm_app_url = url;
          backdrop.querySelector('#v-dorm-preview').innerHTML = renderDocPreview(url, '');
          if (window.db) {
            await window.db.from('applicants').update({ dorm_app_url: url }).eq('id', a.id);
          }
        }
      });
    }

    confirmBtn.addEventListener('click', async () => {
      if (hasPriv && !a.privilege_doc_url) {
        window.UXCore.showToast(
          'error',
          'Помилка верифікації',
          'Завантажте скан-копію документа для підтвердження пільги'
        );
        return;
      }

      a.privilege_verified = true;
      if (a.status === 'new') a.status = 'verified';

      if (window.db) {
        try {
          await window.db
            .from('applicants')
            .update({ privilege_verified: true, status: a.status })
            .eq('id', a.id);
        } catch (err) {
          console.warn('[M2] Update verify:', err);
        }
      }

      window.UXCore.showToast('success', 'Верифіковано', 'Статус пільги підтверджено.');
      close();
      if (typeof onUpdated === 'function') onUpdated();
    });
  }

  function renderDocPreview(url, emptyText) {
    if (!url) {
      return `<div style="color:#888;font-size:12px;">${escapeHtml(emptyText)}</div>`;
    }
    const lower = String(url).toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.startsWith('blob:')) {
      return `<img src="${escapeHtml(url)}" alt="Скан" style="max-width:100%;max-height:220px;border:1px solid #DDD;border-radius:3px;" />`;
    }
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <span style="color:#00A65A;font-weight:600;"><i class="fa-solid fa-file-pdf"></i> Файл завантажено</span>
        <a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="btn btn-default btn-sm">Відкрити документ</a>
      </div>
    `;
  }

  async function uploadDocToStorage(file, folder, applicantId) {
    try {
      if (window.db && window.db.storage) {
        const ext = file.name.split('.').pop();
        const path = `${folder}/${applicantId}_${Date.now()}.${ext}`;
        const { error } = await window.db.storage.from('dteu-docs').upload(path, file, { upsert: true });
        if (error) throw error;
        const { data: pub } = window.db.storage.from('dteu-docs').getPublicUrl(path);
        window.UXCore.showToast('success', 'Файл завантажено', `Збережено у dteu-docs/${folder}/`);
        return pub.publicUrl;
      }
      window.UXCore.showToast('info', 'Офлайн-прев’ю', 'Файл підключено локально (Supabase URL не вказано).');
      return URL.createObjectURL(file);
    } catch (err) {
      window.UXCore.showToast('error', 'Помилка завантаження', err.message || 'Не вдалося зберегти скан.');
      return null;
    }
  }

  /* ------------------------------------------------------------------------
   * Модальне вікно 2.3: Трансфер контингенту («Зарахувати та перенести»)
   * ------------------------------------------------------------------------ */
  function openEnrollOrderModal(applicantsList, onDone) {
    // Блокування при неверифікованій пільзі
    const unverified = applicantsList.filter(
      (a) => a.privilege_type && a.privilege_type !== 'none' && !a.privilege_verified
    );
    if (unverified.length > 0) {
      window.UXCore.showToast(
        'error',
        'Зарахування заблоковано',
        `Необхідна верифікація скана пільги для: ${unverified.map((u) => u.full_name).join(', ')}`
      );
      return;
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog modal-sm">
        <div class="modal-header">
          <h4 class="modal-title">Наказ про зарахування (${applicantsList.length})</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <p style="margin-top:0;font-size:12.5px;color:#444;">
            Після підтвердження статус буде змінено на <strong>Зараховано (enrolled)</strong> — тригер БД автоматично створить особову справу в <code>students</code>, квиток <code>student_cards</code> та ІНП.
          </p>
          <div style="margin-bottom:10px;">
            <label>Номер наказу про зарахування *</label>
            <input id="enr-order-no" class="form-control" style="width:100%;" placeholder="№ 18-с/ПВ" />
          </div>
          <div>
            <label>Дата наказу *</label>
            <input id="enr-order-date" type="date" class="form-control" style="width:100%;" value="${new Date().toISOString().slice(0, 10)}" />
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
          <button type="button" class="btn btn-success btn-sm" id="btn-enr-confirm">
            <i class="fa-solid fa-check"></i> Зарахувати та перенести
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#btn-enr-confirm').addEventListener('click', async () => {
      const orderNo = backdrop.querySelector('#enr-order-no').value.trim();
      const orderDate = backdrop.querySelector('#enr-order-date').value;

      if (!orderNo) {
        window.UXCore.showToast('error', 'Помилка валідації', 'Вкажіть номер наказу про зарахування.');
        return;
      }
      if (!window.UXCore.validateDateNotFuture(orderDate)) {
        window.UXCore.showToast('error', 'Помилка дати', 'Дата наказу не може перевищувати поточну календарну дату.');
        return;
      }

      const confirmed = await window.UXCore.confirmAction(
        `Провести наказ ${orderNo} від ${formatDateUA(orderDate)} та зарахувати ${applicantsList.length} вступника(ів) у контингент?`,
        'Підтвердження трансферу'
      );
      if (!confirmed) return;

      for (const a of applicantsList) {
        a.status = 'enrolled';
        a.order_no = orderNo;
        a.order_date = orderDate;
        state.selectedIds.delete(a.id);

        if (window.db) {
          try {
            await window.db
              .from('applicants')
              .update({ status: 'enrolled', order_no: orderNo, order_date: orderDate })
              .eq('id', a.id);
          } catch (err) {
            console.warn('[M2] Помилка трансферу:', err);
          }
        }
      }

      window.UXCore.showToast(
        'success',
        'Трансфер виконано ✓',
        `Зараховано ${applicantsList.length} слухач(ів) за наказом ${orderNo}.`
      );
      close();
      if (typeof onDone === 'function') onDone();
    });
  }

  /* ------------------------------------------------------------------------
   * Експорт звіту вступної кампанії у CSV
   * ------------------------------------------------------------------------ */
  function exportCsvReport() {
    const rows = getFilteredApplicants();
    const header = ['Реєстр. №', 'ПІБ', 'РНОКПП', 'Школа', 'Код ЄДЕБО', 'Форма', '4-й предмет', 'Пільга', 'Гуртожиток', 'Статус'];
    const lines = [
      header.join(';'),
      ...rows.map((a) => [
        a.reg_number,
        a.full_name,
        a.rnokpp,
        a.school_name,
        a.school_edbo_code,
        STUDY_FORMS[a.study_form] || a.study_form,
        a.fourth_subject,
        PRIVILEGE_LABELS[a.privilege_type] || 'Без пільг',
        a.needs_dorm ? 'Так' : 'Ні',
        (STATUS_META[a.status] && STATUS_META[a.status].label) || a.status
      ].map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
    ];

    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zvit_vstup_2027_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    window.UXCore.showToast('success', 'CSV експортовано', `Збережено ${rows.length} записів.`);
  }

  /* Публічний API модуля */
  return {
    renderApplications,
    renderPrivileges,
    renderTransfer
  };
})();
