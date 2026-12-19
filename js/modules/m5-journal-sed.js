/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 5: Електронний журнал, Моніторинг
 *                              та Канцелярія Сектору (Outlook Split-View)
 * Робота виключно з реальними таблицями Supabase (без демо-даних)
 * ============================================================================
 */

window.M5JournalSed = (function () {
  'use strict';

  const SED_FOLDERS = [
    { key: 'all', label: 'Усі документи', icon: 'fa-inbox' },
    { key: 'draft', label: 'Чернетки', icon: 'fa-file-pen' },
    { key: 'review', label: 'На візуванні', icon: 'fa-eye' },
    { key: 'signing', label: 'Очікує підпису', icon: 'fa-signature' },
    { key: 'returned', label: 'Повернуто на доопрацювання', icon: 'fa-rotate-left' },
    { key: 'signed', label: 'Підписано / Виконано (Архів)', icon: 'fa-box-archive' }
  ];

  const SED_STATUS_META = {
    draft: { label: 'Чернетка', badge: 'badge-default' },
    review: { label: 'На візуванні', badge: 'badge-primary' },
    signing: { label: 'Очікує підпису', badge: 'badge-warning' },
    returned: { label: 'Повернуто', badge: 'badge-danger' },
    signed: { label: 'Підписано / Архів', badge: 'badge-success' }
  };

  const DOC_TYPES = [
    'Доповідна записка', 'Службова записка', 'Акт', 'Подання', 'Графік', 'Звіт', 'Лист', 'Протокол', 'Інше'
  ];

  const state = {
    journalTab: 'matrix', // 'matrix' | 'weekly'
    selectedGroup: 'all',
    groups: [],
    dates: [],
    students: [],
    marks: {}, // student_id -> { date -> mark }
    sedDocs: [],
    sedFolder: 'all',
    sedSearch: '',
    sedSelectedDocId: null,
    sedComposeMode: false,
    sedComposeExpanded: false,
    sedComposeFileUrl: '',
    sedComposeFileName: '',
    actsCreating: false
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

  async function loadAllData() {
    if (!window.db) {
      state.groups = [];
      state.students = [];
      state.sedDocs = [];
      state.marks = {};
      state.dates = [];
      return;
    }
    try {
      const [gRes, sRes, aRes, dRes] = await Promise.all([
        window.db.from('groups').select('id, code, study_form'),
        window.db.from('students').select('*').order('full_name', { ascending: true }),
        window.db.from('attendance_journal').select('*'),
        window.db.from('sector_documents').select('*').order('created_at', { ascending: false })
      ]);

      if (gRes.error) console.warn('[M5] groups:', gRes.error.message);
      if (sRes.error) console.warn('[M5] students:', sRes.error.message);
      if (aRes.error) console.warn('[M5] attendance_journal:', aRes.error.message);
      if (dRes.error) console.warn('[M5] sector_documents:', dRes.error.message);

      state.groups = Array.isArray(gRes.data) ? gRes.data : [];
      state.students = Array.isArray(sRes.data) ? sRes.data : [];
      state.sedDocs = Array.isArray(dRes.data) ? dRes.data : [];

      const marksMap = {};
      const dateSet = new Set();
      (Array.isArray(aRes.data) ? aRes.data : []).forEach((row) => {
        if (!row.student_id || !row.lesson_date) return;
        const dt = String(row.lesson_date).slice(0, 10);
        dateSet.add(dt);
        if (!marksMap[row.student_id]) marksMap[row.student_id] = {};
        marksMap[row.student_id][dt] = row.status_or_score || '';
      });
      state.marks = marksMap;
      state.dates = Array.from(dateSet).sort();
    } catch (err) {
      console.warn('[M5] loadAllData exception:', err);
    }
  }

  function getAbsencesForStudent(studentId) {
    const row = state.marks[studentId] || {};
    return Object.entries(row)
      .filter(([, val]) => String(val).toUpperCase() === 'Н')
      .map(([date]) => date);
  }

  /* ========================================================================
   * ЕЛЕКТРОННИЙ ЖУРНАЛ ВІДВІДУВАНОСТІ + ЩОТИЖНЕВА КАРТКА
   * ======================================================================== */
  async function renderJournal(container) {
    if (!container) return;
    await loadAllData();

    const filteredStudents = state.students.filter(
      (s) => state.selectedGroup === 'all' || s.group_code === state.selectedGroup
    );

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <label>Група</label>
          <select id="m5-j-group" class="form-control">
            <option value="all" ${state.selectedGroup === 'all' ? 'selected' : ''}>Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroup === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>

        <button type="button" class="btn btn-success btn-sm" id="btn-m5-add-date">
          <i class="fa-solid fa-calendar-plus"></i> Додати дату заняття
        </button>

        <div style="margin-left:auto;display:flex;gap:4px;">
          <button type="button" class="btn btn-sm ${state.journalTab === 'matrix' ? 'btn-primary' : 'btn-default'}" id="btn-m5-tab-matrix">
            <i class="fa-solid fa-table"></i> Матриця журналу
          </button>
          <button type="button" class="btn btn-sm ${state.journalTab === 'weekly' ? 'btn-primary' : 'btn-default'}" id="btn-m5-tab-weekly">
            <i class="fa-solid fa-clipboard-list"></i> Зведена щотижнева картка
          </button>
        </div>
      </div>

      <div id="m5-journal-body"></div>
    `;

    const body = document.getElementById('m5-journal-body');
    if (state.journalTab === 'matrix') {
      renderJournalMatrix(body, filteredStudents);
    } else {
      renderWeeklyCard(body, filteredStudents);
    }

    document.getElementById('m5-j-group').addEventListener('change', (e) => {
      state.selectedGroup = e.target.value;
      renderJournal(container);
    });

    document.getElementById('btn-m5-tab-matrix').addEventListener('click', () => {
      state.journalTab = 'matrix';
      renderJournal(container);
    });

    document.getElementById('btn-m5-tab-weekly').addEventListener('click', () => {
      state.journalTab = 'weekly';
      renderJournal(container);
    });

    document.getElementById('btn-m5-add-date').addEventListener('click', () => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-dialog modal-sm">
          <div class="modal-header">
            <h4 class="modal-title">Нова дата заняття</h4>
            <button type="button" class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <label>Дата проведення *</label>
            <input type="date" id="m5-new-date" class="form-control" style="width:100%;" value="${new Date().toISOString().slice(0, 10)}" />
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
            <button type="button" class="btn btn-success btn-sm" id="btn-m5-confirm-date">Додати стовпець</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);
      const close = () => backdrop.remove();
      backdrop.querySelector('.modal-close').addEventListener('click', close);
      backdrop.querySelector('.modal-cancel').addEventListener('click', close);

      backdrop.querySelector('#btn-m5-confirm-date').addEventListener('click', () => {
        const dt = backdrop.querySelector('#m5-new-date').value;
        if (!dt || !window.UXCore.validateDateNotFuture(dt)) {
          window.UXCore.showToast('error', 'Помилка дати', 'Дата заняття не може перевищувати поточну календарну дату.');
          return;
        }
        if (!state.dates.includes(dt)) {
          state.dates.push(dt);
          state.dates.sort();
        }
        close();
        renderJournal(container);
      });
    });
  }

  function renderJournalMatrix(body, students) {
    if (!body) return;
    body.innerHTML = `
      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-table-cells"></i> Журнал успішності та відвідуваності</h3>
          <span style="font-size:11px;color:#858796;">Коди: <b>Пр</b> (присутній) | <b>Н</b> (без поважн.) | <b>Н/П</b> (поважн.) | <b>Х</b> (хвороба) | або бал</span>
        </div>
        <div class="box-body" style="padding:0;">
          <div class="table-responsive">
            <table class="table table-bordered" style="font-size:12px;">
              <thead>
                <tr>
                  <th class="sticky-col" style="width:40px;text-align:center;">№</th>
                  <th class="sticky-col-2" style="min-width:210px;">ПІБ слухача</th>
                  <th style="width:90px;">Група</th>
                  ${state.dates.map((dt) => `<th style="min-width:74px;text-align:center;">${formatDateUA(dt).slice(0, 5)}</th>`).join('')}
                  <th style="width:90px;text-align:center;">Пропусків (Н)</th>
                </tr>
              </thead>
              <tbody>
                ${students.length === 0
                  ? `<tr><td colspan="${state.dates.length + 4}" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>`
                  : students.map((s, idx) => {
                    const rowMarks = state.marks[s.id] || {};
                    const absCount = getAbsencesForStudent(s.id).length;
                    return `
                      <tr>
                        <td class="sticky-col" style="text-align:center;">${idx + 1}</td>
                        <td class="sticky-col-2"><strong>${escapeHtml(s.full_name)}</strong></td>
                        <td><span class="badge badge-primary">${escapeHtml(s.group_code || '—')}</span></td>
                        ${state.dates.map((dt) => `
                          <td style="text-align:center;padding:3px;">
                            <input
                              type="text"
                              class="inline-input m5-mark-input"
                              data-sid="${escapeHtml(s.id)}"
                              data-date="${escapeHtml(dt)}"
                              value="${escapeHtml(rowMarks[dt] || '')}"
                              style="width:52px;height:26px;"
                            />
                          </td>
                        `).join('')}
                        <td style="text-align:center;font-weight:700;color:${absCount >= 3 ? '#E74A3B' : '#3A3B45'};">${absCount}</td>
                      </tr>
                    `;
                  }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll('.m5-mark-input').forEach((inp) => {
      window.UXCore.bindInlineAutoSave(
        inp,
        () => ({ valid: true }),
        async (val) => {
          if (!window.db) throw new Error("Немає з'єднання з Supabase");
          const sid = inp.getAttribute('data-sid');
          const dt = inp.getAttribute('data-date');
          const { error } = await window.db.from('attendance_journal').upsert({
            student_id: sid,
            lesson_date: dt,
            status_or_score: val
          }, { onConflict: 'student_id,lesson_date' });
          if (error) throw error;
          if (!state.marks[sid]) state.marks[sid] = {};
          state.marks[sid][dt] = val;
        }
      );
    });
  }

  function renderWeeklyCard(body, students) {
    if (!body) return;
    body.innerHTML = `
      <div class="box box-success">
        <div class="box-header">
          <h3 class="box-title">Зведена щотижнева картка відвідуваності</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead><tr><th>ПІБ слухача</th><th>Група</th><th style="text-align:center;">Пропусків (Н)</th><th>Причина відсутності</th></tr></thead>
            <tbody>
              ${students.length === 0
                ? '<tr><td colspan="4" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                : students.map((s) => {
                  const abs = getAbsencesForStudent(s.id).length;
                  return `
                    <tr style="${abs >= 3 ? 'background:#FDF2F0;' : ''}">
                      <td><strong>${escapeHtml(s.full_name)}</strong></td>
                      <td><span class="badge badge-primary">${escapeHtml(s.group_code || '—')}</span></td>
                      <td style="text-align:center;font-weight:700;color:${abs >= 3 ? '#E74A3B' : '#3A3B45'};">${abs}</td>
                      <td>
                        <input type="text" class="form-control m5-reason-input" data-sid="${escapeHtml(s.id)}" style="width:100%;height:28px;" value="${escapeHtml(s.reason_note || '')}" placeholder="Вкажіть причину..." />
                      </td>
                    </tr>`;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    body.querySelectorAll('.m5-reason-input').forEach((inp) => {
      window.UXCore.bindInlineAutoSave(
        inp,
        () => ({ valid: true }),
        async (val) => {
          if (!window.db) throw new Error("Немає з'єднання з Supabase");
          const sid = inp.getAttribute('data-sid');
          const { error } = await window.db.from('students').update({ reason_note: val }).eq('id', sid);
          if (error) throw error;
          const st = state.students.find((x) => x.id === sid);
          if (st) st.reason_note = val;
        }
      );
    });
  }

  /* ========================================================================
   * КОНТРОЛЬ ТЕСТІВ ТА АКАДЕМІЧНИХ БОРГІВ
   * ======================================================================== */
  async function renderDebts(container) {
    if (!container) return;
    await loadAllData();

    const riskStudents = state.students.filter((s) => s.has_academic_debt || getAbsencesForStudent(s.id).length >= 3);

    container.innerHTML = `
      <div class="box box-danger">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-triangle-exclamation"></i> Контроль тестів та академічних боргів (${riskStudents.length})</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead>
              <tr>
                <th>ПІБ слухача</th>
                <th>Група</th>
                <th style="text-align:center;">Пропусків (Н)</th>
                <th style="text-align:center;">Здано тестів СДО</th>
                <th>Дедлайн відпрацювання</th>
                <th style="text-align:center;">Ліквідовано</th>
              </tr>
            </thead>
            <tbody>
              ${riskStudents.length === 0
                ? '<tr><td colspan="6" style="text-align:center;color:#858796;padding:24px;">Записів про академічні борги у базі даних ще немає.</td></tr>'
                : riskStudents.map((s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.full_name)}</strong></td>
                    <td><span class="badge badge-primary">${escapeHtml(s.group_code || '—')}</span></td>
                    <td style="text-align:center;font-weight:700;color:#E74A3B;">${getAbsencesForStudent(s.id).length}</td>
                    <td style="text-align:center;"><input type="number" class="inline-input m5-tests-inp" data-sid="${escapeHtml(s.id)}" value="${s.moodle_tests_done || 0}" style="width:60px;" /></td>
                    <td><input type="date" class="form-control m5-deadline-inp" data-sid="${escapeHtml(s.id)}" style="height:28px;" value="${escapeHtml(s.debt_deadline || '')}" /></td>
                    <td style="text-align:center;"><input type="checkbox" class="m5-liq-chk" data-sid="${escapeHtml(s.id)}" ${s.debt_liquidated ? 'checked' : ''} /></td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('.m5-tests-inp').forEach((inp) => {
      window.UXCore.bindInlineAutoSave(inp, () => ({ valid: true }), async (val) => {
        if (!window.db) throw new Error("Немає з'єднання з Supabase");
        const sid = inp.getAttribute('data-sid');
        const { error } = await window.db.from('students').update({ moodle_tests_done: Number(val) || 0 }).eq('id', sid);
        if (error) throw error;
      });
    });

    container.querySelectorAll('.m5-liq-chk').forEach((chk) => {
      chk.addEventListener('change', async () => {
        if (!window.db) return;
        const sid = chk.getAttribute('data-sid');
        const { error } = await window.db.from('students').update({ debt_liquidated: chk.checked }).eq('id', sid);
        if (error) window.UXCore.showToast('error', 'Помилка збереження', error.message);
        else window.UXCore.showToast('success', 'Оновлено', 'Статус ліквідації боргу збережено.');
      });
    });
  }

  /* ========================================================================
   * АКТИ, ДОПОВІДНІ ТА ПОДАННЯ (ЧИСТИЙ СТАРТ)
   * ======================================================================== */
  async function renderActs(container) {
    if (!container) return;
    await loadAllData();

    const isCreating = Boolean(state.actsCreating);
    const docs = state.sedDocs.filter((d) => ['Акт', 'Доповідна записка', 'Подання'].includes(d.doc_type));

    container.innerHTML = `
      <div class="toolbar">
        <button type="button" class="btn btn-success btn-sm" id="btn-act-open-form">
          <i class="fa-solid fa-plus"></i> Створити документ
        </button>
      </div>

      ${isCreating ? `
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-file-pen"></i> Новий документ</h3>
            <button type="button" class="btn btn-default btn-sm" id="btn-act-cancel-form">Закрити форму</button>
          </div>
          <div class="box-body">
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:12px;">
              <div>
                <label>Тип документа</label>
                <select id="act-type" class="form-control" style="width:100%;">
                  <option value="Акт">Акт про невідвідування</option>
                  <option value="Доповідна записка">Доповідна записка</option>
                  <option value="Подання">Подання на відрахування</option>
                </select>
              </div>
              <div>
                <label>Група</label>
                <select id="act-group" class="form-control" style="width:100%;">
                  <option value="">— Оберіть групу —</option>
                  ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}">${escapeHtml(g.code)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label>Слухач</label>
                <select id="act-student" class="form-control" style="width:100%;">
                  <option value="">— Оберіть слухача —</option>
                  ${state.students.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.full_name)} (${escapeHtml(s.group_code || '—')})</option>`).join('')}
                </select>
              </div>
            </div>
            <label>Текст документа</label>
            <textarea id="act-text" class="form-control" style="width:100%;height:140px;padding:10px;font-family:'Times New Roman',serif;font-size:13px;" placeholder="Введіть текст документа..."></textarea>
            <div style="display:flex;gap:8px;margin-top:12px;">
              <button type="button" class="btn btn-success btn-sm" id="btn-act-save"><i class="fa-solid fa-floppy-disk"></i> Зберегти</button>
              <button type="button" class="btn btn-default btn-sm" id="btn-act-word"><i class="fa-solid fa-file-word"></i> Експорт у Word</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-act-sed"><i class="fa-solid fa-paper-plane"></i> Передати в Канцелярію</button>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title">Реєстр створених документів (${docs.length})</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead><tr><th>Індекс</th><th>Дата</th><th>Вид документа</th><th>Заголовок</th><th>Статус</th></tr></thead>
            <tbody>
              ${docs.length === 0
                ? '<tr><td colspan="5" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                : docs.map((d) => {
                  const st = SED_STATUS_META[d.status] || SED_STATUS_META.draft;
                  return `<tr><td><strong>${escapeHtml(d.reg_index)}</strong></td><td>${formatDateUA(d.doc_date)}</td><td>${escapeHtml(d.doc_type)}</td><td>${escapeHtml(d.title)}</td><td><span class="badge ${st.badge}">${st.label}</span></td></tr>`;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('btn-act-open-form').addEventListener('click', () => {
      state.actsCreating = true;
      renderActs(container);
    });
    document.getElementById('btn-act-cancel-form')?.addEventListener('click', () => {
      state.actsCreating = false;
      renderActs(container);
    });

    if (!isCreating) return;

    const saveAct = async (status) => {
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const type = document.getElementById('act-type').value;
      const sid = document.getElementById('act-student').value;
      const st = state.students.find((x) => x.id === sid);
      const bodyText = document.getElementById('act-text').value.trim();
      const payload = {
        reg_index: `04-12/${Math.floor(100 + Math.random() * 899)}-27`,
        doc_date: new Date().toISOString().slice(0, 10),
        doc_type: type,
        title: `${type}${st ? `: ${st.full_name} (${st.group_code || ''})` : ''}`,
        recipient: 'Підготовче відділення ДТЕУ',
        signer: 'Завідувач Підготовчого відділення ДТЕУ',
        status,
        body_text: bodyText,
        group_code: st ? st.group_code : document.getElementById('act-group').value
      };
      const { error } = await window.db.from('sector_documents').insert(payload);
      if (error) {
        window.UXCore.showToast('error', 'Помилка збереження', error.message);
        return;
      }
      state.actsCreating = false;
      window.UXCore.showToast('success', 'Збережено', `Документ ${payload.reg_index} збережено в Supabase.`);
      renderActs(container);
    };

    document.getElementById('btn-act-save').addEventListener('click', () => saveAct('draft'));
    document.getElementById('btn-act-sed').addEventListener('click', () => saveAct('review'));
    document.getElementById('btn-act-word').addEventListener('click', () => {
      const type = document.getElementById('act-type').value;
      const text = document.getElementById('act-text').value.trim();
      window.DocGenerators?.exportDstuDocument({
        title: type.toUpperCase(),
        docNumber: `04-12/${Math.floor(100 + Math.random() * 899)}-27`,
        docDate: new Date().toISOString().slice(0, 10),
        bodyHtml: `<p>${escapeHtml(text).replace(/\n/g, '<br>')}</p>`,
        approverTitle: 'Завідувач Підготовчого відділення ДТЕУ',
        signerTitle: 'Старший студент-куратор'
      });
    });
  }

  /* ========================================================================
   * КАНЦЕЛЯРІЯ (ФОРМАТ СТВОРЕННЯ ЛИСТА GMAIL / OUTLOOK WEB)
   * ======================================================================== */
  async function renderSed(container) {
    if (!container) return;
    await loadAllData();

    const filteredDocs = state.sedDocs.filter((d) => {
      if (state.sedFolder !== 'all' && d.status !== state.sedFolder) return false;
      if (state.sedSearch) {
        const hay = `${d.reg_index} ${d.title} ${d.recipient} ${d.signer} ${d.doc_type}`.toLowerCase();
        if (!hay.includes(state.sedSearch.toLowerCase())) return false;
      }
      return true;
    });

    const activeDoc = state.sedDocs.find((d) => d.id === state.sedSelectedDocId) || filteredDocs[0] || null;
    const isComposing = Boolean(state.sedComposeMode);
    const isExpanded = Boolean(state.sedComposeExpanded);

    container.innerHTML = `
      <div class="outlook-split-view" style="${isExpanded ? 'grid-template-columns: 1fr;' : ''}">
        ${!isExpanded ? `
        <div class="outlook-folders">
          <button type="button" class="btn btn-primary btn-sm" id="btn-sed-new" style="width:100%;margin-bottom:8px;">
            <i class="fa-solid fa-plus"></i> Новий документ
          </button>
          ${SED_FOLDERS.map((f) => {
            const cnt = f.key === 'all' ? state.sedDocs.length : state.sedDocs.filter((d) => d.status === f.key).length;
            return `
              <div class="outlook-folder-item ${state.sedFolder === f.key ? 'active' : ''}" data-folder="${f.key}">
                <span><i class="fa-solid ${f.icon}" style="width:16px;"></i> ${f.label}</span>
                <span class="badge ${f.key === 'returned' && cnt > 0 ? 'badge-danger' : 'badge-default'}" style="font-size:10px;">${cnt}</span>
              </div>
            `;
          }).join('')}
        </div>

        <div class="outlook-list">
          <div style="padding:8px;border-bottom:1px solid #E3E6F0;background:#F8F9FC;">
            <input type="text" id="sed-search" class="form-control" style="width:100%;height:30px;" placeholder="Пошук: індекс, заголовок, підписант..." value="${escapeHtml(state.sedSearch)}" />
          </div>
          ${filteredDocs.length === 0
            ? '<div style="padding:24px;text-align:center;color:#858796;">Записів у базі даних ще немає.</div>'
            : filteredDocs.map((d) => {
              const st = SED_STATUS_META[d.status] || SED_STATUS_META.draft;
              return `
                <div class="outlook-doc-card ${!isComposing && activeDoc && activeDoc.id === d.id ? 'active' : ''}" data-id="${escapeHtml(d.id)}">
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin-bottom:3px;">
                    <span><strong>${escapeHtml(d.reg_index)}</strong> • ${escapeHtml(d.doc_type)}</span>
                    <span class="badge ${st.badge}" style="font-size:9.5px;">${st.label}</span>
                  </div>
                  <div style="font-weight:700;font-size:12.5px;color:#3A3B45;margin-bottom:3px;">${escapeHtml(d.title)}</div>
                  <div style="font-size:11px;color:#858796;display:flex;justify-content:space-between;">
                    <span>Кому: ${escapeHtml(d.recipient)}</span>
                    <span>${d.file_url || d.signed_file_url ? '📎' : ''} ${formatDateUA(d.doc_date)}</span>
                  </div>
                </div>
              `;
            }).join('')}
        </div>
        ` : ''}

        <div class="outlook-reading-pane" style="padding:0;display:flex;flex-direction:column;">
          ${isComposing ? renderSedComposePaneHtml() : `<div style="padding:16px;">${activeDoc ? renderSedReadingPaneHtml(activeDoc) : '<p style="color:#858796;">Оберіть документ зі списку або натисніть «+ Новий документ».</p>'}</div>`}
        </div>
      </div>
    `;

    container.querySelectorAll('.outlook-folder-item').forEach((el) => {
      el.addEventListener('click', () => {
        state.sedFolder = el.getAttribute('data-folder');
        state.sedComposeMode = false;
        state.sedComposeExpanded = false;
        renderSed(container);
      });
    });

    document.getElementById('sed-search')?.addEventListener('input', (e) => {
      state.sedSearch = e.target.value;
      renderSed(container);
    });

    container.querySelectorAll('.outlook-doc-card').forEach((el) => {
      el.addEventListener('click', () => {
        state.sedSelectedDocId = el.getAttribute('data-id');
        state.sedComposeMode = false;
        state.sedComposeExpanded = false;
        renderSed(container);
      });
    });

    document.getElementById('btn-sed-new')?.addEventListener('click', () => {
      state.sedComposeMode = true;
      state.sedComposeFileUrl = '';
      state.sedComposeFileName = '';
      renderSed(container);
    });

    if (isComposing) {
      bindSedComposeEvents(container);
    } else if (activeDoc) {
      document.getElementById('sed-status-select')?.addEventListener('change', async (e) => {
        if (!window.db) return;
        const nextStatus = e.target.value;
        const { error } = await window.db.from('sector_documents').update({ status: nextStatus }).eq('id', activeDoc.id);
        if (error) {
          window.UXCore.showToast('error', 'Помилка оновлення', error.message);
          return;
        }
        activeDoc.status = nextStatus;
        window.UXCore.showToast('success', 'Статус оновлено', `Документ переведено у «${SED_STATUS_META[nextStatus].label}».`);
        renderSed(container);
      });

      document.getElementById('btn-sed-delete')?.addEventListener('click', async () => {
        const ok = await window.UXCore.confirmAction(`Видалити документ ${activeDoc.reg_index}?`, 'Видалення з канцелярії');
        if (!ok || !window.db) return;
        const { error } = await window.db.from('sector_documents').delete().eq('id', activeDoc.id);
        if (error) {
          window.UXCore.showToast('error', 'Помилка видалення', error.message);
          return;
        }
        state.sedSelectedDocId = null;
        renderSed(container);
      });
    }
  }

  function renderSedComposePaneHtml() {
    const rowStyle = 'display:flex;align-items:center;border-bottom:1px solid #E3E6F0;padding:6px 14px;gap:10px;font-size:12.5px;';
    const inputStyle = 'flex:1;border:none;outline:none;font-size:13px;background:transparent;padding:4px 0;';
    return `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #E3E6F0;background:#F8F9FC;">
        <button type="button" class="btn btn-primary btn-sm" id="compose-send">
          <i class="fa-solid fa-paper-plane"></i> Створити документ
        </button>
        <div style="display:flex;align-items:center;gap:6px;">
          <label class="btn btn-default btn-sm" title="Прикріпити файл" style="cursor:pointer;margin:0;">
            <i class="fa-solid fa-paperclip"></i>
            <input type="file" id="compose-file" style="display:none;" accept=".pdf,.doc,.docx,.xlsx,.png,.jpg" />
          </label>
          <button type="button" class="btn btn-default btn-sm" id="compose-discard" title="Відхилити чернетку"><i class="fa-solid fa-trash"></i></button>
          <button type="button" class="btn btn-default btn-sm" id="compose-expand" title="Розгорнути">
            <i class="fa-solid ${state.sedComposeExpanded ? 'fa-down-left-and-up-right-to-center' : 'fa-up-right-from-square'}"></i>
          </button>
        </div>
      </div>

      <div style="${rowStyle}">
        <span style="width:95px;color:#858796;font-weight:600;">Кому:</span>
        <input id="compose-recipient" style="${inputStyle}" value="Підготовче відділення ДТЕУ" />
      </div>
      <div style="${rowStyle}">
        <span style="width:95px;color:#858796;font-weight:600;">На підпис:</span>
        <input id="compose-signer" style="${inputStyle}" placeholder="ПІБ підписанта" />
        <input id="compose-deadline" type="date" style="border:1px solid #D1D3E2;border-radius:4px;padding:2px 6px;font-size:12px;" />
      </div>
      <div style="${rowStyle}">
        <span style="width:95px;color:#858796;font-weight:600;">Вид / Індекс:</span>
        <select id="compose-type" style="border:none;outline:none;background:transparent;font-size:12.5px;margin-right:10px;">
          ${DOC_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}
        </select>
        <input id="compose-index" style="${inputStyle}" value="04-12/${Math.floor(100 + Math.random() * 899)}-27" />
      </div>
      <div style="${rowStyle}">
        <span style="width:95px;color:#858796;font-weight:600;">Заголовок:</span>
        <input id="compose-title" style="${inputStyle};font-weight:600;" placeholder="Тема документа..." />
      </div>
      <textarea id="compose-body" style="flex:1;width:100%;min-height:340px;border:none;outline:none;padding:16px;font-size:13.5px;font-family:var(--font-family);resize:none;" placeholder="Введіть текст службового документа..."></textarea>
    `;
  }

  function bindSedComposeEvents(container) {
    document.getElementById('compose-expand').addEventListener('click', () => {
      state.sedComposeExpanded = !state.sedComposeExpanded;
      renderSed(container);
    });
    document.getElementById('compose-discard').addEventListener('click', () => {
      state.sedComposeMode = false;
      state.sedComposeExpanded = false;
      renderSed(container);
    });
    document.getElementById('compose-send').addEventListener('click', async () => {
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const title = document.getElementById('compose-title').value.trim();
      if (!title) {
        window.UXCore.showToast('error', 'Не вказано заголовок', 'Заповніть поле «Заголовок».');
        return;
      }
      const payload = {
        reg_index: document.getElementById('compose-index').value.trim(),
        doc_date: new Date().toISOString().slice(0, 10),
        doc_type: document.getElementById('compose-type').value,
        title,
        recipient: document.getElementById('compose-recipient').value.trim(),
        signer: document.getElementById('compose-signer').value.trim(),
        deadline: document.getElementById('compose-deadline').value || null,
        status: 'draft',
        body_text: document.getElementById('compose-body').value
      };
      const { error } = await window.db.from('sector_documents').insert(payload);
      if (error) {
        window.UXCore.showToast('error', 'Помилка збереження', error.message);
        return;
      }
      state.sedComposeMode = false;
      state.sedComposeExpanded = false;
      window.UXCore.showToast('success', 'Документ створено', `Збережено картку ${payload.reg_index}.`);
      renderSed(container);
    });
  }

  function renderSedReadingPaneHtml(d) {
    const st = SED_STATUS_META[d.status] || SED_STATUS_META.draft;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #E3E6F0;padding-bottom:10px;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
        <div>
          <h4 style="margin:0;color:#3A3B45;">${escapeHtml(d.reg_index)} — ${escapeHtml(d.doc_type)}</h4>
          <span class="badge ${st.badge}">${st.label}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <select id="sed-status-select" class="form-control" style="height:28px;font-size:12px;">
            ${Object.entries(SED_STATUS_META).map(([k, v]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-danger btn-sm" id="btn-sed-delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>

      <h3 style="font-size:15px;margin-bottom:10px;">${escapeHtml(d.title)}</h3>
      <table class="table table-bordered" style="font-size:12px;margin-bottom:14px;">
        <tr><td style="width:140px;"><strong>Дата документа</strong></td><td>${formatDateUA(d.doc_date)}</td></tr>
        <tr><td><strong>Адресат («Кому»)</strong></td><td>${escapeHtml(d.recipient)}</td></tr>
        <tr><td><strong>На підпис</strong></td><td>${escapeHtml(d.signer)}</td></tr>
        <tr><td><strong>Контрольний термін</strong></td><td>${d.deadline ? formatDateUA(d.deadline) : '—'}</td></tr>
      </table>
      ${d.body_text ? `<div style="white-space:pre-wrap;font-size:13px;padding:12px;background:#F8F9FC;border:1px solid #E3E6F0;border-radius:4px;">${escapeHtml(d.body_text)}</div>` : ''}
    `;
  }

  return {
    renderJournal,
    renderDebts,
    renderActs,
    renderSed
  };
})();
