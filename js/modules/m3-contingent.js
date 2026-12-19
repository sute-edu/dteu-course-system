/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 3: Управління контингентом
 * Робота виключно з реальними таблицями Supabase (без демо-даних)
 * ============================================================================
 */

window.M3Contingent = (function () {
  'use strict';

  const FOURTH_SUBJECTS = [
    'Іноземна мова', 'Біологія', 'Географія', 'Фізика', 'Хімія', 'Українська література', 'Змішана група'
  ];

  const GRANT_CATEGORIES = {
    military_active: 'Чинний військовослужбовець',
    veteran_2022: 'Ветеран (після 24.02.2022)',
    captivity_released: 'Особа, звільнена з полону',
    tot_combat_zone: 'Мешканець ТОТ / зони бойових дій'
  };

  const STATUS_LABELS = {
    studying: { label: 'Навчається', badge: 'badge-success' },
    graduated: { label: 'Випущений', badge: 'badge-primary' },
    dismissed: { label: 'Відрахований', badge: 'badge-danger' }
  };

  const state = {
    groups: [],
    students: [],
    curators: [],
    grants: [],
    cards: [],
    issuedCertificates: [],
    selectedGroupId: null,
    selectedGroupUnlocked: false,
    selectedStudentId: null,
    studentTab: 'general',
    selectedCardStudentId: null,
    certGroup: 'all',
    certStudentId: null,
    certProjectGrades: [],
    certRegNo: '',
    grantFilterGroup: 'all',
    grantFilterStatus: 'all'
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

  async function ensureDataLoaded() {
    if (!window.db) {
      state.groups = [];
      state.students = [];
      state.curators = [];
      state.grants = [];
      state.cards = [];
      return;
    }
    try {
      const [gRes, sRes, cRes, grRes, cardRes] = await Promise.all([
        window.db.from('groups').select('*').order('code', { ascending: true }),
        window.db.from('students').select('*').order('full_name', { ascending: true }),
        window.db.from('curators').select('id, full_name'),
        window.db.from('grants_registry').select('*'),
        window.db.from('student_cards').select('*')
      ]);
      state.groups = Array.isArray(gRes.data) ? gRes.data : [];
      state.students = Array.isArray(sRes.data) ? sRes.data : [];
      state.curators = Array.isArray(cRes.data) ? cRes.data : [];
      state.grants = Array.isArray(grRes.data) ? grRes.data : [];
      state.cards = Array.isArray(cardRes.data) ? cardRes.data : [];
    } catch (err) {
      console.warn('[M3] Supabase load warning:', err);
    }
  }

  /* ========================================================================
   * КОНСТРУКТОР НАВЧАЛЬНИХ ГРУП НУЛЬОВОГО КУРСУ
   * ======================================================================== */
  async function renderGroups(container) {
    if (!container) return;
    await ensureDataLoaded();
    if (!state.selectedGroupId && state.groups.length > 0) state.selectedGroupId = state.groups[0].id;
    const grp = state.groups.find((g) => g.id === state.selectedGroupId) || null;
    const inGroup = grp ? state.students.filter((s) => s.group_id === grp.id) : [];
    const unassigned = state.students.filter((s) => !s.group_id);
    const overLimit = grp && inGroup.length >= (Number(grp.max_capacity) || 25);

    container.innerHTML = `
      <div class="master-detail-grid">
        <div>
          <div class="box box-primary">
            <div class="box-header">
              <h3 class="box-title"><i class="fa-solid fa-people-group"></i> Навчальні групи (${state.groups.length})</h3>
              <button type="button" class="btn btn-success btn-sm" id="btn-m3-new-group">
                <i class="fa-solid fa-plus"></i> Створити групу
              </button>
            </div>
            <div class="box-body" style="padding:8px;">
              <table class="table table-bordered" style="font-size:12px;">
                <thead><tr><th>Шифр</th><th>Форма</th><th>4-й предмет</th><th>К-сть</th></tr></thead>
                <tbody>
                  ${state.groups.length === 0
                    ? '<tr><td colspan="4" style="text-align:center;color:#858796;padding:18px;">Записів у базі даних ще немає.</td></tr>'
                    : state.groups.map((g) => {
                      const cnt = state.students.filter((s) => s.group_id === g.id).length;
                      const act = g.id === state.selectedGroupId;
                      return `
                        <tr class="m3-grp-row" data-id="${escapeHtml(g.id)}" style="cursor:pointer;${act ? 'background:#EAECF4;border-left:3px solid #4E73DF;' : ''}">
                          <td><strong>${escapeHtml(g.code)}</strong></td>
                          <td>${g.study_form === 'remote' ? 'Дист.' : 'Денна'}</td>
                          <td>${escapeHtml(g.fourth_subject || '—')}</td>
                          <td>${cnt}/${g.max_capacity || 25}</td>
                        </tr>
                      `;
                    }).join('')}
                </tbody>
              </table>
            </div>
          </div>

          ${grp ? `
          <div class="box box-warning">
            <div class="box-header">
              <h3 class="box-title">Паспорт групи ${escapeHtml(grp.code)}</h3>
            </div>
            <div class="box-body">
              <div style="display:grid; gap:8px;">
                <div><label>Шифр групи</label><input id="grp-code" class="form-control" style="width:100%;" value="${escapeHtml(grp.code)}" /></div>
                <div>
                  <label>Форма навчання</label>
                  <select id="grp-form" class="form-control" style="width:100%;">
                    <option value="day" ${grp.study_form === 'day' ? 'selected' : ''}>Денна</option>
                    <option value="remote" ${grp.study_form === 'remote' ? 'selected' : ''}>Дистанційна</option>
                  </select>
                </div>
                <div>
                  <label>4-й предмет НМТ</label>
                  <select id="grp-subj" class="form-control" style="width:100%;">
                    ${FOURTH_SUBJECTS.map((s) => `<option value="${escapeHtml(s)}" ${grp.fourth_subject === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
                  </select>
                </div>
                <div style="display:flex;gap:8px;">
                  <div style="flex:1;"><label>Ліміт місць</label><input id="grp-max" type="number" min="1" max="50" class="form-control" style="width:100%;" value="${grp.max_capacity || 25}" /></div>
                  <div style="flex:2;"><label>Лінійний куратор</label><input id="grp-curator" class="form-control" style="width:100%;" value="${escapeHtml(grp.curator_name || '')}" /></div>
                </div>
                <button type="button" class="btn btn-warning btn-sm" id="btn-grp-save-unlock" style="width:100%;">
                  <i class="fa-solid fa-lock-open"></i> Зберегти параметри групи
                </button>
              </div>
            </div>
          </div>` : ''}
        </div>

        <div id="m3-group-roster-panel">
          <div class="box box-primary">
            <div class="box-header">
              <h3 class="box-title">Нерозподілені зараховані слухачі (${unassigned.length})</h3>
              <span class="badge ${state.selectedGroupUnlocked ? 'badge-success' : 'badge-warning'}">
                ${state.selectedGroupUnlocked ? 'РОЗБЛОКОВАНО' : 'ЗБЕРЕЖІТЬ ПАСПОРТ ГРУПИ'}
              </span>
            </div>
            <div class="box-body" style="padding:8px;">
              <table class="table table-bordered" style="font-size:12px;">
                <thead><tr><th>ПІБ</th><th>Форма</th><th>4-й предмет</th><th style="width:60px;text-align:center;">У групу</th></tr></thead>
                <tbody>
                  ${unassigned.length === 0 ? '<tr><td colspan="4" style="text-align:center;color:#858796;">Нерозподілених слухачів немає.</td></tr>' :
                    unassigned.map((s) => `
                      <tr>
                        <td><strong>${escapeHtml(s.full_name)}</strong></td>
                        <td>${s.study_form === 'remote' ? 'Дистанційна' : 'Денна'}</td>
                        <td>${escapeHtml(s.fourth_subject || '—')}</td>
                        <td style="text-align:center;">
                          <button type="button" class="btn btn-primary btn-sm btn-transfer-in" data-gate="true" data-sid="${escapeHtml(s.id)}" ${overLimit || !grp ? 'disabled' : ''}>[→]</button>
                        </td>
                      </tr>
                    `).join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="box box-success">
            <div class="box-header">
              <h3 class="box-title">
                Склад групи ${grp ? escapeHtml(grp.code) : ''} —
                <span style="color:${overLimit ? '#E74A3B' : '#1CC88A'};font-weight:700;">${inGroup.length} / ${grp ? grp.max_capacity || 25 : 25} місць</span>
              </h3>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-default btn-sm" id="btn-grp-export-csv" ${!grp ? 'disabled' : ''}><i class="fa-solid fa-file-csv"></i> CSV</button>
                <button type="button" class="btn btn-danger btn-sm" id="btn-grp-approve" data-gate="true" ${!grp ? 'disabled' : ''}>
                  <i class="fa-solid fa-stamp"></i> Затвердити групу
                </button>
              </div>
            </div>
            <div class="box-body" style="padding:8px;">
              <table class="table table-bordered" style="font-size:12px;">
                <thead><tr><th>№</th><th>ПІБ</th><th>Форма</th><th>4-й предмет</th><th style="width:60px;text-align:center;">Вилучити</th></tr></thead>
                <tbody>
                  ${inGroup.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:#858796;">Група порожня.</td></tr>' :
                    inGroup.map((s, i) => `
                      <tr>
                        <td>${i + 1}</td>
                        <td><strong>${escapeHtml(s.full_name)}</strong></td>
                        <td>${s.study_form === 'remote' ? 'Дистанційна' : 'Денна'}</td>
                        <td>${escapeHtml(s.fourth_subject || '—')}</td>
                        <td style="text-align:center;">
                          <button type="button" class="btn btn-default btn-sm btn-transfer-out" data-gate="true" data-sid="${escapeHtml(s.id)}">[←]</button>
                        </td>
                      </tr>
                    `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    window.UXCore.applyGatekeeping('#m3-group-roster-panel', state.selectedGroupUnlocked && Boolean(grp));

    container.querySelectorAll('.m3-grp-row').forEach((row) => {
      row.addEventListener('click', () => {
        state.selectedGroupId = row.getAttribute('data-id');
        state.selectedGroupUnlocked = false;
        renderGroups(container);
      });
    });

    document.getElementById('btn-m3-new-group').addEventListener('click', async () => {
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const nextIdx = String(state.groups.length + 1).padStart(2, '0');
      const payload = {
        code: `ПВ-${nextIdx}-Д`,
        study_form: 'day',
        fourth_subject: FOURTH_SUBJECTS[0],
        max_capacity: 25,
        curator_name: '',
        status: 'draft'
      };
      const { data, error } = await window.db.from('groups').insert(payload).select().single();
      if (error) {
        window.UXCore.showToast('error', 'Помилка створення', error.message);
        return;
      }
      state.selectedGroupId = data.id;
      state.selectedGroupUnlocked = false;
      window.UXCore.showToast('success', 'Групу створено', `${payload.code} додано до Supabase.`);
      renderGroups(container);
    });

    document.getElementById('btn-grp-save-unlock')?.addEventListener('click', async () => {
      if (!grp || !window.db) return;
      const payload = {
        code: document.getElementById('grp-code').value.trim() || grp.code,
        study_form: document.getElementById('grp-form').value,
        fourth_subject: document.getElementById('grp-subj').value,
        max_capacity: Number(document.getElementById('grp-max').value) || 25,
        curator_name: document.getElementById('grp-curator').value.trim()
      };
      const { error } = await window.db.from('groups').update(payload).eq('id', grp.id);
      if (error) {
        window.UXCore.showToast('error', 'Помилка оновлення', error.message);
        return;
      }
      state.selectedGroupUnlocked = true;
      window.UXCore.showToast('success', 'Параметри збережено', `Комплектування групи ${payload.code} розблоковано.`);
      renderGroups(container);
    });

    container.querySelectorAll('.btn-transfer-in').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.db || !grp) return;
        const sid = btn.getAttribute('data-sid');
        const s = state.students.find((x) => x.id === sid);
        if (!s) return;
        if (s.study_form !== grp.study_form || s.fourth_subject !== grp.fourth_subject) {
          window.UXCore.showToast('warning', 'Увага: розбіжність профілю', 'Форма навчання або 4-й предмет слухача відрізняється від параметрів групи.');
        }
        const { error } = await window.db.from('students').update({ group_id: grp.id, group_code: grp.code }).eq('id', sid);
        if (error) {
          window.UXCore.showToast('error', 'Помилка переведення', error.message);
          return;
        }
        renderGroups(container);
      });
    });

    container.querySelectorAll('.btn-transfer-out').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.db) return;
        const sid = btn.getAttribute('data-sid');
        const { error } = await window.db.from('students').update({ group_id: null, group_code: '' }).eq('id', sid);
        if (error) {
          window.UXCore.showToast('error', 'Помилка вилучення', error.message);
          return;
        }
        renderGroups(container);
      });
    });

    document.getElementById('btn-grp-approve')?.addEventListener('click', async () => {
      if (!window.db || !grp) return;
      const ok = await window.UXCore.confirmAction(`Затвердити склад групи ${grp.code} (${inGroup.length} слухачів)?`, 'Затвердження групи');
      if (!ok) return;
      const { error } = await window.db.from('groups').update({ status: 'active' }).eq('id', grp.id);
      if (error) {
        window.UXCore.showToast('error', 'Помилка затвердження', error.message);
        return;
      }
      window.UXCore.showToast('success', 'Групу затверджено', `Склад ${grp.code} зафіксовано в Supabase.`);
    });

    document.getElementById('btn-grp-export-csv')?.addEventListener('click', () => {
      if (!grp) return;
      const csv = '\ufeff№;ПІБ;Форма;4-й предмет;Статус\n' + inGroup.map((s, i) => `${i + 1};"${s.full_name}";${s.study_form};"${s.fourth_subject}";${s.status}`).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      a.download = `group_${grp.code}.csv`;
      a.click();
    });
  }

  /* ========================================================================
   * ОСОБОВІ СПРАВИ СЛУХАЧІВ (5 структурованих блоків)
   * ======================================================================== */
  async function renderPersonalFiles(container) {
    if (!container) return;
    await ensureDataLoaded();
    if (!state.selectedStudentId && state.students.length > 0) state.selectedStudentId = state.students[0].id;
    const s = state.students.find((x) => x.id === state.selectedStudentId) || null;
    const stMeta = STATUS_LABELS[s?.status] || STATUS_LABELS.studying;

    container.innerHTML = `
      <div class="master-detail-grid ratio-25-75">
        <div class="box box-primary">
          <div class="box-header"><h3 class="box-title">Слухачі (${state.students.length})</h3></div>
          <div class="box-body" style="padding:8px;">
            <table class="table table-bordered" style="font-size:12px;">
              <tbody>
                ${state.students.length === 0
                  ? '<tr><td style="text-align:center;color:#858796;padding:18px;">Записів у базі даних ще немає.</td></tr>'
                  : state.students.map((item) => `
                    <tr class="m3-st-row" data-id="${escapeHtml(item.id)}" style="cursor:pointer;${item.id === s?.id ? 'background:#EAECF4;border-left:3px solid #4E73DF;' : ''}">
                      <td>
                        <strong>${escapeHtml(item.full_name)}</strong>
                        <div style="font-size:10.5px;color:#858796;">${escapeHtml(item.group_code || 'Без групи')} • ${item.study_form === 'remote' ? 'Дист.' : 'Денна'}</div>
                      </td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title">${s ? `${escapeHtml(s.full_name)} <span class="badge ${stMeta.badge}">${stMeta.label}</span>` : 'Особова справа слухача'}</h3>
          </div>
          <div class="box-body">
            ${s ? `
              <ul class="nav-tabs" id="m3-student-tabs">
                ${[
                  ['general', '1. Загальні відомості'],
                  ['orders', '2. Рух / Накази'],
                  ['docs', '3. Облікові документи'],
                  ['dorm', '4. Гуртожиток'],
                  ['finance', '5. Фінанси та гранти']
                ].map(([k, lbl]) => `<li class="${state.studentTab === k ? 'active' : ''}"><a href="javascript:void(0)" data-tab="${k}">${lbl}</a></li>`).join('')}
              </ul>
              <div id="m3-student-tab-body"></div>
            ` : '<div style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</div>'}
          </div>
        </div>
      </div>
    `;

    if (!s) return;
    renderStudentTabBody(s);

    container.querySelectorAll('.m3-st-row').forEach((r) => {
      r.addEventListener('click', () => {
        state.selectedStudentId = r.getAttribute('data-id');
        renderPersonalFiles(container);
      });
    });

    container.querySelectorAll('#m3-student-tabs a[data-tab]').forEach((a) => {
      a.addEventListener('click', () => {
        state.studentTab = a.getAttribute('data-tab');
        container.querySelectorAll('#m3-student-tabs li').forEach((li) => li.classList.remove('active'));
        a.parentElement.classList.add('active');
        renderStudentTabBody(s);
      });
    });
  }

  function renderStudentTabBody(s) {
    const body = document.getElementById('m3-student-tab-body');
    if (!body || !s) return;

    if (state.studentTab === 'general') {
      const avatar = s.photo_url ? `<img src="${escapeHtml(s.photo_url)}" style="width:100%;height:100%;object-fit:cover;" />` : window.UXCore.renderDefaultAvatar(s.gender || 'M');
      body.innerHTML = `
        <div style="display:flex;gap:16px;flex-wrap:wrap;">
          <div style="width:96px;height:116px;border:1px solid #C8D1DC;border-radius:3px;overflow:hidden;background:#F4F6F9;flex-shrink:0;">${avatar}</div>
          <div style="flex:1;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
            <div><label>ПІБ</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.full_name)}" readonly /></div>
            <div><label>РНОКПП</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.rnokpp || '—')}" readonly /></div>
            <div><label>Телефон</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.phone || '—')}" readonly /></div>
            <div><label>Email</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.email || '—')}" readonly /></div>
            <div><label>Базова школа / ліцей</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.school_name || '—')}" readonly /></div>
            <div><label>Код школи ЄДЕБО</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.school_edbo_code || '—')}" readonly /></div>
          </div>
        </div>`;
    } else if (state.studentTab === 'orders') {
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:14px;">
          <div><label>Наказ про зарахування</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.enroll_order_no || '')}" readonly /></div>
          <div><label>Дата наказу про зарахування</label><input type="date" class="form-control" style="width:100%;" value="${escapeHtml(s.enroll_order_date || '')}" readonly /></div>
          <div><label>Джерело фінансування</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.funding_source || 'Контракт')}" readonly /></div>
        </div>
        <hr style="border:none;border-top:1px solid #E3E6F0;margin:12px 0;" />
        <div style="font-weight:700;margin-bottom:8px;">Випуск / Звільнення (відрахування)</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
          <div><label>Причина</label><input id="ord-reason" class="form-control" style="width:100%;" value="${escapeHtml(s.dismiss_reason || '')}" /></div>
          <div><label>№ наказу про випуск/звільнення</label><input id="ord-no" class="form-control" style="width:100%;" value="${escapeHtml(s.dismiss_order_no || '')}" /></div>
          <div><label>Дата наказу</label><input id="ord-date" type="date" class="form-control" style="width:100%;" value="${escapeHtml(s.dismiss_order_date || '')}" /></div>
          <div><label>Фактична дата випуску/відрахування</label><input id="ord-fact" type="date" class="form-control" style="width:100%;" value="${escapeHtml(s.dismiss_fact_date || '')}" /></div>
        </div>
        <button type="button" class="btn btn-success btn-sm" id="btn-save-orders" style="margin-top:12px;">Зберегти рух контингенту</button>
      `;
      body.querySelector('#btn-save-orders').addEventListener('click', async () => {
        if (!window.db) return;
        const d1 = body.querySelector('#ord-date').value;
        const d2 = body.querySelector('#ord-fact').value;
        if ((d1 && !window.UXCore.validateDateNotFuture(d1)) || (d2 && !window.UXCore.validateDateNotFuture(d2))) {
          window.UXCore.showToast('error', 'Помилка дати', 'Дата наказу чи випуску не може перевищувати поточну календарну дату.');
          return;
        }
        const payload = {
          dismiss_reason: body.querySelector('#ord-reason').value.trim(),
          dismiss_order_no: body.querySelector('#ord-no').value.trim(),
          dismiss_order_date: d1 || null,
          dismiss_fact_date: d2 || null
        };
        const { error } = await window.db.from('students').update(payload).eq('id', s.id);
        if (error) {
          window.UXCore.showToast('error', 'Помилка збереження', error.message);
          return;
        }
        Object.assign(s, payload);
        window.UXCore.showToast('success', 'Збережено', 'Реквізити наказу оновлено в Supabase.');
      });
    } else if (state.studentTab === 'docs') {
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
          <div><label>Шифр навчальної групи</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.group_code || '—')}" readonly /></div>
          <div><label>Студентський квиток №</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.student_card_no || 'Не згенеровано')}" readonly /></div>
          <div><label>Електронна залікова книжка №</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.record_book_no || '—')}" readonly /></div>
          <div><label>Читацький квиток бібліотеки №</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.library_card_no || '—')}" readonly /></div>
        </div>`;
    } else if (state.studentTab === 'dorm') {
      const log = Array.isArray(s.dorm_rules_log) ? s.dorm_rules_log : [];
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:12px;">
          <div><label>Потреба в гуртожитку</label><input class="form-control" style="width:100%;" value="${s.needs_dorm ? 'Так' : 'Ні'}" readonly /></div>
          <div><label>Гуртожиток</label><input class="form-control" style="width:100%;" value="${escapeHtml(s.dorm_no || '')}" readonly /></div>
          <div><label>Поверх / Кімната</label><input class="form-control" style="width:100%;" value="${escapeHtml(`${s.dorm_floor || ''} / ${s.dorm_room || ''}`)}" readonly /></div>
          <div><label>Дата ордера</label><input type="date" class="form-control" style="width:100%;" value="${escapeHtml(s.dorm_order_date || '')}" readonly /></div>
        </div>
        <table class="table table-bordered" style="font-size:12px;">
          <thead><tr><th>Місяць</th><th>Дотримання правил</th><th>Компенсація (грн)</th></tr></thead>
          <tbody>
            ${log.length === 0 ? '<tr><td colspan="3" style="text-align:center;color:#858796;">Щомісячних відміток ще немає.</td></tr>' :
              log.map((l) => `<tr><td>${escapeHtml(l.month)}</td><td>${l.rules_ok ? '<span style="color:#1CC88A;">✓ Без порушень</span>' : '<span style="color:#E74A3B;">✕ Порушення</span>'}</td><td>${l.compensation} грн</td></tr>`).join('')}
          </tbody>
        </table>`;
    } else {
      const gr = state.grants.find((g) => g.student_id === s.id);
      body.innerHTML = gr
        ? `<div class="box box-success" style="margin:0;"><div class="box-body"><strong>Державний грант активний:</strong> ${gr.monthly_amount} грн/міс. × ${gr.months_count} міс. = <strong>${gr.monthly_amount * gr.months_count} грн</strong>. Доплата слухача: <strong>${gr.student_balance_due} грн</strong>.</div></div>`
        : `<p style="color:#858796;">Державний грант не призначено. Перейдіть у розділ «Державний грант» для оформлення.</p>`;
    }
  }

  /* ========================================================================
   * АКАДЕМІЧНІ ДОВІДКИ (СТИЛЬ 1С)
   * ======================================================================== */
  async function renderCertificates(container) {
    if (!container) return;
    await ensureDataLoaded();

    const selectedGroup = state.certGroup || 'all';
    const groupStudents = selectedGroup === 'all'
      ? state.students
      : state.students.filter((s) => s.group_code === selectedGroup);
    const activeStudent = state.students.find((s) => s.id === state.certStudentId) || groupStudents[0] || null;
    const projectGrades = state.certProjectGrades || [];
    const totalCredits = projectGrades.reduce((sum, g) => sum + (Number(g.credits_ects) || 0), 0);
    const avgScore = projectGrades.length
      ? (projectGrades.reduce((sum, g) => sum + (Number(g.total_100) || 0), 0) / projectGrades.length).toFixed(1)
      : '0.0';
    const defaultCertNo = state.certRegNo || `АД-ПВ-${new Date().getFullYear()}-${String(state.issuedCertificates.length + 1).padStart(3, '0')}`;

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <label>Група</label>
          <select id="cert-group-sel" class="form-control">
            <option value="all" ${selectedGroup === 'all' ? 'selected' : ''}>Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${selectedGroup === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-group" style="flex:1;min-width:220px;">
          <label>Слухач</label>
          <select id="cert-student-sel" class="form-control" style="width:100%;">
            ${groupStudents.map((s) => `<option value="${escapeHtml(s.id)}" ${activeStudent && activeStudent.id === s.id ? 'selected' : ''}>${escapeHtml(s.full_name)} (${escapeHtml(s.group_code || '—')})</option>`).join('')}
          </select>
        </div>
        <button type="button" class="btn btn-success" id="btn-cert-build">
          <i class="fa-solid fa-file-circle-plus"></i> Сформувати проєкт довідки
        </button>
      </div>

      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-file-contract"></i> Проєкт академічної довідки</h3>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <label style="margin:0;">Реєстр. №:</label>
            <input id="cert-reg-no" class="form-control" style="width:160px;height:28px;" value="${escapeHtml(defaultCertNo)}" />
            <button type="button" class="btn btn-warning btn-sm" id="btn-cert-save" ${projectGrades.length === 0 ? 'disabled' : ''}>
              <i class="fa-solid fa-floppy-disk"></i> Зберегти та присвоїти номер
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-cert-print" ${!activeStudent ? 'disabled' : ''}>
              <i class="fa-solid fa-qrcode"></i> Друк / Експорт PDF з QR-кодом
            </button>
          </div>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead>
              <tr>
                <th style="width:40px;text-align:center;">№</th>
                <th>Освітній компонент</th>
                <th style="width:110px;text-align:center;">Кредити ЄКТС</th>
                <th style="width:110px;text-align:center;">Бал (100)</th>
                <th style="width:90px;text-align:center;">ЄКТС</th>
                <th style="width:110px;text-align:center;">Бал НМТ</th>
              </tr>
            </thead>
            <tbody>
              ${projectGrades.length === 0
                ? '<tr><td colspan="6" style="text-align:center;color:#858796;padding:18px;">Оберіть групу та слухача і натисніть «Сформувати проєкт довідки».</td></tr>'
                : projectGrades.map((g, i) => `
                  <tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td><strong>${escapeHtml(g.discipline_name)}</strong></td>
                    <td style="text-align:center;">${g.credits_ects ?? '—'}</td>
                    <td style="text-align:center;">${g.total_100 ?? '—'}</td>
                    <td style="text-align:center;"><strong>${escapeHtml(g.ects_grade || '—')}</strong></td>
                    <td style="text-align:center;">${g.nmt_200 ?? '—'}</td>
                  </tr>
                `).join('')}
            </tbody>
            <tfoot>
              <tr style="background:#F8F9FC;font-weight:700;">
                <td colspan="2" style="text-align:right;">Підсумок:</td>
                <td style="text-align:center;">${totalCredits}</td>
                <td style="text-align:center;">Сер.: ${avgScore}</td>
                <td colspan="2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="box box-success">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-book"></i> Журнал виданих академічних довідок (${state.issuedCertificates.length})</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead>
              <tr>
                <th>№ довідки</th>
                <th>Дата видачі</th>
                <th>ПІБ слухача</th>
                <th>Група</th>
                <th style="text-align:center;">Кредити ЄКТС</th>
                <th style="text-align:center;">Середній бал</th>
                <th style="width:140px;text-align:center;">Дія</th>
              </tr>
            </thead>
            <tbody>
              ${state.issuedCertificates.length === 0
                ? '<tr><td colspan="7" style="text-align:center;color:#858796;padding:14px;">Журнал виданих довідок порожній.</td></tr>'
                : state.issuedCertificates.map((c) => `
                  <tr>
                    <td><strong>${escapeHtml(c.reg_no)}</strong></td>
                    <td>${formatDateUA(c.issued_at)}</td>
                    <td>${escapeHtml(c.student_name)}</td>
                    <td>${escapeHtml(c.group_code || '—')}</td>
                    <td style="text-align:center;">${c.total_credits}</td>
                    <td style="text-align:center;">${c.avg_score}</td>
                    <td style="text-align:center;">
                      <button type="button" class="btn btn-primary btn-sm btn-cert-reprint" data-id="${escapeHtml(c.id)}">
                        <i class="fa-solid fa-print"></i> Повторний друк
                      </button>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('cert-group-sel').addEventListener('change', (e) => {
      state.certGroup = e.target.value;
      state.certStudentId = null;
      state.certProjectGrades = [];
      renderCertificates(container);
    });

    document.getElementById('cert-student-sel').addEventListener('change', (e) => {
      state.certStudentId = e.target.value;
      state.certProjectGrades = [];
      renderCertificates(container);
    });

    document.getElementById('btn-cert-build').addEventListener('click', async () => {
      if (!activeStudent) {
        window.UXCore.showToast('warning', 'Оберіть слухача', 'У вибраній групі немає слухачів.');
        return;
      }
      let rows = [];
      if (window.db) {
        const { data } = await window.db
          .from('exam_grades')
          .select('discipline_name, credits_ects, total_100, ects_grade, nmt_200')
          .eq('student_id', activeStudent.id);
        rows = Array.isArray(data) ? data : [];
      }
      state.certProjectGrades = rows;
      state.certRegNo = `АД-ПВ-${new Date().getFullYear()}-${String(state.issuedCertificates.length + 1).padStart(3, '0')}`;
      if (rows.length === 0) {
        window.UXCore.showToast('info', 'Оцінки відсутні', 'Для обраного слухача ще немає записів у таблиці exam_grades.');
      }
      renderCertificates(container);
    });

    document.getElementById('btn-cert-save').addEventListener('click', () => {
      if (!activeStudent || projectGrades.length === 0) return;
      const regNo = document.getElementById('cert-reg-no').value.trim() || defaultCertNo;
      state.issuedCertificates.unshift({
        id: 'cert-' + Date.now(),
        reg_no: regNo,
        issued_at: new Date().toISOString().slice(0, 10),
        student_id: activeStudent.id,
        student_name: activeStudent.full_name,
        group_code: activeStudent.group_code,
        total_credits: totalCredits,
        avg_score: avgScore,
        grades: [...projectGrades]
      });
      window.UXCore.showToast('success', 'Довідку збережено', `Зареєстровано під № ${regNo}.`);
      renderCertificates(container);
    });

    document.getElementById('btn-cert-print').addEventListener('click', () => {
      if (!activeStudent) return;
      window.DocGenerators.generateAcademicCertificate(activeStudent, projectGrades.length ? projectGrades : undefined);
    });

    container.querySelectorAll('.btn-cert-reprint').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = state.issuedCertificates.find((c) => c.id === btn.getAttribute('data-id'));
        if (!rec) return;
        const st = state.students.find((s) => s.id === rec.student_id) || { id: rec.student_id, full_name: rec.student_name, group_code: rec.group_code };
        window.DocGenerators.generateAcademicCertificate(st, rec.grades);
      });
    });
  }

  /* ========================================================================
   * ДЕРЖАВНИЙ ГРАНТ (СТРОГИЙ ТАБЛИЧНО-ДОКУМЕНТНИЙ СТИЛЬ 1С)
   * ======================================================================== */
  async function renderGrants(container) {
    if (!container) return;
    await ensureDataLoaded();

    const filterGroup = state.grantFilterGroup || 'all';
    const filterStatus = state.grantFilterStatus || 'all';

    const filtered = state.grants.filter((g) => {
      const st = state.students.find((x) => x.id === g.student_id);
      if (filterGroup !== 'all' && (!st || st.group_code !== filterGroup)) return false;
      if (filterStatus !== 'all' && g.status !== filterStatus) return false;
      return true;
    });

    const sumCoverage = filtered.reduce((acc, g) => acc + ((Number(g.monthly_amount) || 0) * (Number(g.months_count) || 0)), 0);
    const sumDue = filtered.reduce((acc, g) => acc + (Number(g.student_balance_due) || 0), 0);

    container.innerHTML = `
      <div class="toolbar">
        <button type="button" class="btn btn-success btn-sm" id="btn-gr-new-doc">
          <i class="fa-solid fa-plus"></i> Нове призначення гранту
        </button>
        <div class="toolbar-group">
          <label>Група</label>
          <select id="gr-f-group" class="form-control">
            <option value="all" ${filterGroup === 'all' ? 'selected' : ''}>Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${filterGroup === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-group">
          <label>Статус</label>
          <select id="gr-f-status" class="form-control">
            <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Усі статуси</option>
            <option value="approved" ${filterStatus === 'approved' ? 'selected' : ''}>Затверджено</option>
            <option value="pending" ${filterStatus === 'pending' ? 'selected' : ''}>На перевірці</option>
          </select>
        </div>
        <button type="button" class="btn btn-default btn-sm" id="btn-gr-act" style="margin-left:auto;">
          <i class="fa-solid fa-file-invoice-dollar"></i> Сформувати акт звірки для бухгалтерії
        </button>
      </div>

      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-hand-holding-dollar"></i> Бухгалтерський реєстр державних грантів (${filtered.length})</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead>
              <tr>
                <th style="width:36px;text-align:center;">№</th>
                <th>ПІБ слухача / Група</th>
                <th>РНОКПП</th>
                <th>Категорія</th>
                <th style="text-align:center;">Грант / міс.</th>
                <th style="text-align:center;">Міс.</th>
                <th style="text-align:right;">Нараховано (грн)</th>
                <th style="text-align:right;">Доплата слухача</th>
                <th>Статус покриття</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0
                ? '<tr><td colspan="9" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                : filtered.map((g, i) => {
                  const st = state.students.find((x) => x.id === g.student_id);
                  const cov = (Number(g.monthly_amount) || 0) * (Number(g.months_count) || 0);
                  const due = Math.max(0, (Number(g.total_tuition) || 0) - cov);
                  return `
                    <tr>
                      <td style="text-align:center;">${i + 1}</td>
                      <td><strong>${escapeHtml(st ? st.full_name : g.student_id)}</strong><div style="font-size:10.5px;color:#858796;">${escapeHtml(st ? st.group_code : '—')}</div></td>
                      <td>${escapeHtml(g.rnokpp)}</td>
                      <td>${escapeHtml(GRANT_CATEGORIES[g.category] || g.category)}</td>
                      <td style="text-align:center;">${g.monthly_amount}</td>
                      <td style="text-align:center;">${g.months_count}</td>
                      <td style="text-align:right;"><strong>${cov.toFixed(2)}</strong></td>
                      <td style="text-align:right;"><strong>${due.toFixed(2)}</strong></td>
                      <td>${due === 0 ? '<span class="badge badge-success">100% покриття</span>' : `<span class="badge badge-warning">Доплата ${due} грн</span>`}</td>
                    </tr>`;
                }).join('')}
            </tbody>
            <tfoot>
              <tr style="background:#F8F9FC;font-weight:700;">
                <td colspan="6" style="text-align:right;">Разом за реєстром:</td>
                <td style="text-align:right;">${sumCoverage.toFixed(2)} грн</td>
                <td style="text-align:right;">${sumDue.toFixed(2)} грн</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    `;

    document.getElementById('gr-f-group').addEventListener('change', (e) => {
      state.grantFilterGroup = e.target.value;
      renderGrants(container);
    });
    document.getElementById('gr-f-status').addEventListener('change', (e) => {
      state.grantFilterStatus = e.target.value;
      renderGrants(container);
    });

    document.getElementById('btn-gr-act').addEventListener('click', () => {
      const csv = '\ufeff№;ПІБ;РНОКПП;Категорія;Нараховано грн;Доплата грн\n' +
        filtered.map((g, i) => {
          const st = state.students.find((x) => x.id === g.student_id);
          const cov = (Number(g.monthly_amount) || 0) * (Number(g.months_count) || 0);
          return `${i + 1};"${st ? st.full_name : g.student_id}";${g.rnokpp};"${GRANT_CATEGORIES[g.category] || g.category}";${cov};${g.student_balance_due || 0}`;
        }).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      a.download = `akt_zvirky_grant_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
    });

    document.getElementById('btn-gr-new-doc').addEventListener('click', () => openGrantDocumentModal(() => renderGrants(container)));
  }

  function openGrantDocumentModal(onSaved) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width:680px;">
        <div class="modal-header">
          <h4 class="modal-title"><i class="fa-solid fa-file-signature"></i> Документ: Призначення державного гранту</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div style="font-weight:700;color:#3A3B45;margin-bottom:8px;">1. Підстава та претендент</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
            <div>
              <label>Слухач денної форми *</label>
              <select id="gm-student" class="form-control" style="width:100%;">
                ${state.students.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.full_name)} (${s.study_form === 'remote' ? 'Дистанційна' : 'Денна'})</option>`).join('')}
              </select>
            </div>
            <div>
              <label>Пільгова категорія *</label>
              <select id="gm-cat" class="form-control" style="width:100%;">
                ${Object.entries(GRANT_CATEGORIES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
              </select>
            </div>
            <div style="grid-column:1 / -1;">
              <label>Рапорт / наказ командування (для військовослужбовців)</label>
              <input id="gm-file" type="file" class="form-control" style="width:100%;padding-top:5px;" accept=".pdf,.jpg,.jpeg,.png" />
            </div>
          </div>

          <div style="font-weight:700;color:#3A3B45;margin-bottom:8px;">2. Розрахунок покриття вартості навчання</div>
          <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;margin-bottom:10px;">
            <div><label>Сума гранту (до 3000 грн/міс.)</label><input id="gm-amount" type="number" max="3000" min="0" value="3000" class="form-control" style="width:100%;" /></div>
            <div><label>Термін (3–6 міс.)</label><input id="gm-months" type="number" min="3" max="6" value="5" class="form-control" style="width:100%;" /></div>
            <div><label>Повна вартість курсу (грн)</label><input id="gm-tuition" type="number" min="0" value="15000" class="form-control" style="width:100%;" /></div>
          </div>
          <div id="gm-saldo-box" style="padding:10px;border:1px solid #E3E6F0;border-radius:4px;background:#F8F9FC;font-weight:600;"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
          <button type="button" class="btn btn-success btn-sm" id="gm-save">Провести та призначити грант</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    const calcSaldo = () => {
      const a = Math.min(3000, Number(backdrop.querySelector('#gm-amount').value) || 0);
      const m = Math.max(3, Math.min(6, Number(backdrop.querySelector('#gm-months').value) || 3));
      const t = Number(backdrop.querySelector('#gm-tuition').value) || 0;
      const cov = a * m;
      const due = Math.max(0, t - cov);
      backdrop.querySelector('#gm-saldo-box').innerHTML = due === 0
        ? `<span style="color:#1CC88A;">✓ Покриття грантом: ${cov} грн — Навчання безоплатне (100% покриття)</span>`
        : `<span style="color:#C87F0A;">Покриття грантом: ${cov} грн | Сума доплати слухача: <strong>${due} грн</strong></span>`;
    };
    ['#gm-amount', '#gm-months', '#gm-tuition'].forEach((id) => backdrop.querySelector(id).addEventListener('input', calcSaldo));
    calcSaldo();

    backdrop.querySelector('#gm-save').addEventListener('click', async () => {
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const sid = backdrop.querySelector('#gm-student').value;
      const st = state.students.find((x) => x.id === sid);
      const cat = backdrop.querySelector('#gm-cat').value;
      const amount = Math.min(3000, Number(backdrop.querySelector('#gm-amount').value) || 0);
      const months = Math.max(3, Math.min(6, Number(backdrop.querySelector('#gm-months').value) || 3));
      const tuition = Number(backdrop.querySelector('#gm-tuition').value) || 0;
      const fileInput = backdrop.querySelector('#gm-file');

      if (!st) return;
      if (st.study_form === 'remote') {
        window.UXCore.showToast('error', 'Відмова у призначенні гранту', 'Державний грант надається виключно слухачам денної форми навчання!');
        return;
      }
      if (cat === 'military_active' && fileInput.files.length === 0) {
        window.UXCore.showToast('error', 'Немає підтвердження', 'Для чинних військовослужбовців обов’язково завантажте рапорт або наказ командування.');
        return;
      }
      if (state.grants.some((g) => g.rnokpp === st.rnokpp)) {
        window.UXCore.showToast('error', 'Повторний грант заборонено', `РНОКПП ${st.rnokpp} вже є у реєстрі грантоотримувачів.`);
        return;
      }

      let militaryDocUrl = '';
      if (fileInput.files.length > 0 && window.db.storage) {
        const file = fileInput.files[0];
        const ext = file.name.split('.').pop();
        const path = `grants/${st.id}_${Date.now()}.${ext}`;
        const { error: upErr } = await window.db.storage.from('dteu-docs').upload(path, file, { upsert: true });
        if (!upErr) {
          const { data: pub } = window.db.storage.from('dteu-docs').getPublicUrl(path);
          militaryDocUrl = pub.publicUrl;
        }
      }

      const cov = amount * months;
      const due = Math.max(0, tuition - cov);
      const payload = {
        student_id: sid,
        rnokpp: st.rnokpp || '',
        category: cat,
        monthly_amount: amount,
        months_count: months,
        total_tuition: tuition,
        student_balance_due: due,
        military_doc_url: militaryDocUrl,
        status: 'approved'
      };
      const { error } = await window.db.from('grants_registry').insert(payload);
      if (error) {
        window.UXCore.showToast('error', 'Помилка збереження', error.message);
        return;
      }
      window.UXCore.showToast('success', 'Грант проведено', due === 0 ? 'Навчання безоплатне (100% покриття).' : `Доплата слухача: ${due} грн.`);
      close();
      if (typeof onSaved === 'function') onSaved();
    });
  }

  /* ========================================================================
   * СТУДЕНТСЬКІ КВИТКИ (55% / 45%)
   * ======================================================================== */
  async function renderIdCards(container) {
    if (!container) return;
    await ensureDataLoaded();
    if (!state.selectedCardStudentId && state.students.length > 0) state.selectedCardStudentId = state.students[0].id;

    const selectedStudent = state.students.find((s) => s.id === state.selectedCardStudentId) || null;
    const selectedCard = selectedStudent ? state.cards.find((c) => c.student_id === selectedStudent.id) : null;
    const cardNo = selectedCard ? selectedCard.card_number : (selectedStudent?.student_card_no || '—');

    container.innerHTML = `
      <div class="toolbar">
        <button type="button" class="btn btn-primary btn-sm" id="btn-m3-batch-gen" ${state.students.length === 0 ? 'disabled' : ''}>
          <i class="fa-solid fa-wand-magic-sparkles"></i> Пакетно згенерувати для групи
        </button>
        <button type="button" class="btn btn-default btn-sm" id="btn-m3-batch-pdf" ${state.cards.length === 0 ? 'disabled' : ''}>
          <i class="fa-solid fa-file-pdf"></i> Експорт зведеного PDF (A4, сітка 2×4)
        </button>
      </div>

      <div class="master-detail-grid ratio-55-45">
        <div class="box box-primary">
          <div class="box-header"><h3 class="box-title">Реєстр посвідчень слухачів</h3></div>
          <div class="box-body" style="padding:8px;">
            <table class="table table-bordered" style="font-size:12px;">
              <thead><tr><th>ПІБ слухача</th><th>№ квитка (6 цифр)</th><th>Статус</th><th>Дії</th></tr></thead>
              <tbody>
                ${state.students.length === 0
                  ? '<tr><td colspan="4" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                  : state.students.map((s) => {
                    const card = state.cards.find((c) => c.student_id === s.id);
                    const num = card ? card.card_number : (s.student_card_no || '');
                    const status = card ? card.status : 'none';
                    return `
                      <tr>
                        <td><strong>${escapeHtml(s.full_name)}</strong><div style="font-size:10.5px;color:#858796;">${escapeHtml(s.group_code || '—')}</div></td>
                        <td><input type="text" class="inline-input m3-card-num-input" data-sid="${escapeHtml(s.id)}" maxlength="6" value="${escapeHtml(num)}" style="width:76px;" /></td>
                        <td><span class="badge ${status === 'active' ? 'badge-success' : status === 'annulled' ? 'badge-danger' : 'badge-default'}">${status === 'active' ? 'Активний' : status === 'annulled' ? 'Анульовано' : 'Немає'}</span></td>
                        <td>
                          <div class="action-triggers">
                            <button type="button" class="btn-flag btn-m3-card-view" data-sid="${escapeHtml(s.id)}">Перегляд</button>
                            <button type="button" class="btn-flag btn-flag-danger btn-m3-card-annul" data-sid="${escapeHtml(s.id)}">Анулювати</button>
                          </div>
                        </td>
                      </tr>`;
                  }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="box box-success">
          <div class="box-header"><h3 class="box-title">Прев’ю студентського квитка</h3></div>
          <div class="box-body" style="display:flex;flex-direction:column;align-items:center;gap:12px;">
            ${selectedStudent
              ? `${window.DocGenerators.buildStudentCardHtml(selectedStudent, cardNo)}
                 <button type="button" class="btn btn-primary btn-sm" id="btn-m3-card-png">
                   <i class="fa-solid fa-image"></i> Завантажити PNG
                 </button>`
              : '<div style="color:#858796;padding:24px;">Немає обраного слухача.</div>'}
          </div>
        </div>
      </div>
    `;

    if (selectedStudent && cardNo !== '—') {
      window.DocGenerators.renderBarcode('#card-barcode', cardNo);
    }

    container.querySelectorAll('.m3-card-num-input').forEach((input) => {
      window.UXCore.bindInlineAutoSave(
        input,
        (val) => {
          if (!/^\d{6}$/.test(val)) return { valid: false, error: 'Номер має містити 6 цифр.' };
          const sid = input.getAttribute('data-sid');
          const dup = state.cards.some((c) => c.card_number === val && c.student_id !== sid);
          if (dup) return { valid: false, error: 'Номер квитка вже зайнятий іншим слухачем.' };
          return { valid: true };
        },
        async (val) => {
          if (!window.db) throw new Error("Немає з'єднання з Supabase");
          const sid = input.getAttribute('data-sid');
          const { error: stErr } = await window.db.from('students').update({ student_card_no: val }).eq('id', sid);
          if (stErr) throw stErr;
          const existingCard = state.cards.find((c) => c.student_id === sid);
          if (existingCard) {
            const { error } = await window.db.from('student_cards').update({ card_number: val }).eq('id', existingCard.id);
            if (error) throw error;
          } else {
            const { error } = await window.db.from('student_cards').insert({
              student_id: sid,
              card_number: val,
              status: 'active',
              issue_date: new Date().toISOString().slice(0, 10)
            });
            if (error) throw error;
          }
          if (sid === state.selectedCardStudentId) renderIdCards(container);
        }
      );
    });

    container.querySelectorAll('.btn-m3-card-view').forEach((b) => {
      b.addEventListener('click', () => {
        state.selectedCardStudentId = b.getAttribute('data-sid');
        renderIdCards(container);
      });
    });

    container.querySelectorAll('.btn-m3-card-annul').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!window.db) return;
        const sid = b.getAttribute('data-sid');
        const card = state.cards.find((c) => c.student_id === sid);
        if (!card) return;
        const ok = await window.UXCore.confirmAction('Анулювати поточне посвідчення слухача?', 'Анулювання квитка');
        if (!ok) return;
        const { error } = await window.db.from('student_cards').update({ status: 'annulled' }).eq('id', card.id);
        if (error) {
          window.UXCore.showToast('error', 'Помилка анулювання', error.message);
          return;
        }
        window.UXCore.showToast('warning', 'Квиток анульовано', 'Статус змінено на «Анульовано».');
        renderIdCards(container);
      });
    });

    document.getElementById('btn-m3-card-png')?.addEventListener('click', () => {
      window.DocGenerators.exportCardToPng('student-card', `student_card_${cardNo}.png`);
    });

    document.getElementById('btn-m3-batch-gen')?.addEventListener('click', async () => {
      if (!window.db) return;
      const missing = state.students.filter((s) => !state.cards.some((c) => c.student_id === s.id));
      if (missing.length === 0) {
        window.UXCore.showToast('info', 'Усі квитки згенеровано', 'Для кожного слухача вже є посвідчення.');
        return;
      }
      const ok = await window.UXCore.confirmAction(`Згенерувати квитки для ${missing.length} слухачів?`, 'Пакетна генерація');
      if (!ok) return;
      let maxNo = state.cards.reduce((max, c) => Math.max(max, Number(c.card_number) || 0), 498979);
      const payload = missing.map((s) => {
        maxNo += 1;
        return {
          student_id: s.id,
          card_number: String(maxNo),
          status: 'active',
          issue_date: new Date().toISOString().slice(0, 10)
        };
      });
      const { error } = await window.db.from('student_cards').insert(payload);
      if (error) {
        window.UXCore.showToast('error', 'Помилка генерації', error.message);
        return;
      }
      window.UXCore.showToast('success', 'Готово', `Згенеровано ${payload.length} студентських квитків.`);
      renderIdCards(container);
    });

    document.getElementById('btn-m3-batch-pdf')?.addEventListener('click', () => {
      const activeData = state.cards
        .filter((c) => c.status === 'active')
        .map((c) => ({ card_number: c.card_number, student: state.students.find((s) => s.id === c.student_id) }))
        .filter((x) => Boolean(x.student));
      window.DocGenerators.exportCardsBatchToPdf(activeData, 'PV-ALL');
    });
  }

  return {
    renderGroups,
    renderPersonalFiles,
    renderCertificates,
    renderGrants,
    renderIdCards
  };
})();
