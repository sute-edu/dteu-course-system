/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 5: Електронний журнал, Моніторинг
 *                              та Канцелярія Сектору (СЕД Outlook)
 * Крок 6: Модулі 5.1 (Журнал), 5.2 (Академборги), 5.3 (Акти ДСТУ), 5.4 (СЕД)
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

  const DSTU_TYPES = [
    'Доповідна записка', 'Службова записка', 'Акт', 'Подання', 'Графік', 'Звіт', 'Лист', 'Протокол', 'Інше'
  ];

  const state = {
    journalTab: 'matrix', // 'matrix' | 'weekly'
    selectedGroup: 'ПВ-01-Д',
    dates: ['2026-12-10', '2026-12-14', '2026-12-17'],
    students: [
      { id: 'st-1', full_name: 'Бондар Артем Віталійович', group_code: 'ПВ-01-Д', moodle_tests_done: 4, has_academic_debt: false, debt_deadline: '', debt_liquidated: false, reason_note: '' },
      { id: 'st-2', full_name: 'Мельник Софія Ігорівна', group_code: 'ПВ-01-Д', moodle_tests_done: 1, has_academic_debt: true, debt_deadline: '2026-12-25', debt_liquidated: false, reason_note: 'Без поважної причини' },
      { id: 'st-3', full_name: 'Ткаченко Максим Олегович', group_code: 'ПВ-02-З', moodle_tests_done: 2, has_academic_debt: true, debt_deadline: '2026-12-28', debt_liquidated: false, reason_note: 'Хвороба' }
    ],
    // student_id -> { date -> value }
    marks: {
      'st-1': { '2026-12-10': 'Пр', '2026-12-14': '10', '2026-12-17': 'Пр' },
      'st-2': { '2026-12-10': 'Н', '2026-12-14': 'Н', '2026-12-17': 'Н' },
      'st-3': { '2026-12-10': 'Х', '2026-12-14': 'Н/П', '2026-12-17': 'Пр' }
    },
    sedDocs: [
      {
        id: 'doc-1', reg_index: '04-12/018-27', doc_date: '2026-12-18', doc_type: 'Доповідна записка',
        title: 'Про стан верифікації документів грантоотримувачів групи ПВ-01-Д',
        recipient: 'Завідувачу Підготовчого відділення ДТЕУ', signer: 'Іваненко О. П.',
        deadline: '2026-12-20', status: 'signing', file_url: '', signed_file_url: '', group_code: 'ПВ-01-Д'
      },
      {
        id: 'doc-2', reg_index: '04-12/019-27', doc_date: '2026-12-17', doc_type: 'Акт',
        title: 'Акт про невідвідування занять слухачкою Мельник С. І.',
        recipient: 'Підготовче відділення ДТЕУ', signer: 'Завідувач Сектору',
        deadline: '2026-12-19', status: 'review', file_url: '', signed_file_url: '', group_code: 'ПВ-01-Д'
      }
    ],
    sedFolder: 'all',
    sedSearch: '',
    sedSelectedDocId: 'doc-1'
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

  function getAbsencesForStudent(studentId) {
    const row = state.marks[studentId] || {};
    return Object.entries(row)
      .filter(([, val]) => String(val).toUpperCase() === 'Н')
      .map(([date]) => date);
  }

  /* ========================================================================
   * МОДУЛЬ 5.1: ЕЛЕКТРОННИЙ ЖУРНАЛ ТА ЗВЕДЕНА ТИЖНЕВА КАРТКА ВІДВІДУВАНОСТІ
   * ======================================================================== */
  function renderJournal(container) {
    if (!container) return;

    container.innerHTML = `
      <ul class="nav-tabs" id="m5-j-tabs">
        <li class="${state.journalTab === 'matrix' ? 'active' : ''}">
          <a href="javascript:void(0)" data-tab="matrix"><i class="fa-solid fa-table-cells"></i> Електронний журнал групи</a>
        </li>
        <li class="${state.journalTab === 'weekly' ? 'active' : ''}">
          <a href="javascript:void(0)" data-tab="weekly"><i class="fa-solid fa-clipboard-check"></i> Зведена щотижнева картка відвідуваності</a>
        </li>
      </ul>
      <div id="m5-journal-body"></div>
    `;

    container.querySelectorAll('#m5-j-tabs a[data-tab]').forEach((a) => {
      a.addEventListener('click', () => {
        state.journalTab = a.getAttribute('data-tab');
        renderJournal(container);
      });
    });

    const body = document.getElementById('m5-journal-body');
    if (state.journalTab === 'matrix') {
      renderJournalMatrix(body);
    } else {
      renderWeeklyCard(body);
    }
  }

  function renderJournalMatrix(body) {
    const rows = state.students.filter((s) => state.selectedGroup === 'all' || s.group_code === state.selectedGroup);

    body.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <label>Група</label>
          <select id="m5-j-group" class="form-control">
            <option value="all" ${state.selectedGroup === 'all' ? 'selected' : ''}>Усі групи</option>
            <option value="ПВ-01-Д" ${state.selectedGroup === 'ПВ-01-Д' ? 'selected' : ''}>ПВ-01-Д</option>
            <option value="ПВ-02-З" ${state.selectedGroup === 'ПВ-02-З' ? 'selected' : ''}>ПВ-02-З</option>
          </select>
        </div>
        <button type="button" class="btn btn-success btn-sm" id="btn-m5-add-date">
          <i class="fa-solid fa-calendar-plus"></i> + Додати дату заняття
        </button>
        <div style="font-size:11.5px;color:#555;">
          Коди: <b>Пр</b> присутній | <b>Н</b> відсутній | <b>Н/П</b> поважна | <b>Х</b> хвороба | або бал (1–12)
        </div>
      </div>

      <div class="box box-primary">
        <div class="box-body" style="padding:0;">
          <div class="table-responsive">
            <table class="table table-bordered" style="font-size:12px;">
              <thead>
                <tr>
                  <th class="sticky-col" style="width:36px;text-align:center;">№</th>
                  <th class="sticky-col-2" style="min-width:210px;">ПІБ слухача</th>
                  ${state.dates.map((d) => `<th style="min-width:90px;text-align:center;">${formatDateUA(d)}</th>`).join('')}
                  <th style="min-width:90px;text-align:center;">Пропусків (Н)</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map((s, idx) => {
                  const rowMarks = state.marks[s.id] || {};
                  const absCount = getAbsencesForStudent(s.id).length;
                  return `
                    <tr style="${absCount >= 3 ? 'background:#FDF2F0;' : ''}">
                      <td class="sticky-col" style="text-align:center;">${idx + 1}</td>
                      <td class="sticky-col-2"><strong>${escapeHtml(s.full_name)}</strong></td>
                      ${state.dates.map((d) => `
                        <td style="text-align:center;">
                          <div class="inline-edit-wrap">
                            <input
                              type="text"
                              class="inline-input m5-mark-input"
                              data-sid="${escapeHtml(s.id)}"
                              data-date="${escapeHtml(d)}"
                              value="${escapeHtml(rowMarks[d] || '')}"
                              style="width:52px;"
                            />
                          </div>
                        </td>
                      `).join('')}
                      <td style="text-align:center;font-weight:700;color:${absCount >= 3 ? '#DD4B39' : '#333'};">${absCount}</td>
                    </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    document.getElementById('m5-j-group').addEventListener('change', (e) => {
      state.selectedGroup = e.target.value;
      renderJournalMatrix(body);
    });

    document.getElementById('btn-m5-add-date').addEventListener('click', () => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-dialog modal-sm">
          <div class="modal-header"><h4 class="modal-title">Нова дата заняття</h4><button type="button" class="modal-close">&times;</button></div>
          <div class="modal-body">
            <label>Дата заняття (без майбутніх дат)</label>
            <input id="nd-date" type="date" class="form-control" style="width:100%;margin-bottom:10px;" value="${new Date().toISOString().slice(0, 10)}" />
            <label>Тема заняття</label>
            <input id="nd-topic" class="form-control" style="width:100%;" placeholder="Практикум НМТ" />
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
            <button type="button" class="btn btn-success btn-sm" id="nd-save">Розблокувати стовпець</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);
      const close = () => backdrop.remove();
      backdrop.querySelector('.modal-close').addEventListener('click', close);
      backdrop.querySelector('.modal-cancel').addEventListener('click', close);
      backdrop.querySelector('#nd-save').addEventListener('click', () => {
        const d = backdrop.querySelector('#nd-date').value;
        if (!window.UXCore.validateDateNotFuture(d)) {
          window.UXCore.showToast('error', 'Заборона майбутніх дат', 'Дата заняття не може перевищувати сьогоднішню дату.');
          return;
        }
        if (!state.dates.includes(d)) state.dates.push(d);
        close();
        renderJournalMatrix(body);
      });
    });

    body.querySelectorAll('.m5-mark-input').forEach((input) => {
      window.UXCore.bindInlineAutoSave(
        input,
        (val) => {
          if (!val) return { valid: true };
          const ok = /^(ПР|Н|Н\/П|Х|\d{1,2})$/i.test(val.trim());
          return ok ? { valid: true } : { valid: false, error: 'Введіть Пр, Н, Н/П, Х або бал (0–12).' };
        },
        async (val) => {
          const sid = input.getAttribute('data-sid');
          const d = input.getAttribute('data-date');
          if (!state.marks[sid]) state.marks[sid] = {};
          state.marks[sid][d] = val.trim();
          if (window.db) {
            await window.db.from('attendance_journal').upsert({ student_id: sid, lesson_date: d, mark_or_status: val.trim() });
          }
        }
      );
    });
  }

  function renderWeeklyCard(body) {
    body.innerHTML = `
      <div class="box box-success">
        <div class="box-header">
          <h3 class="box-title">Зведена щотижнева картка відвідуваності по підготовчому відділенню</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead><tr><th>ПІБ слухача</th><th>Група</th><th>Пропусків (Н)</th><th>Причина відсутності (редагується куратором)</th></tr></thead>
            <tbody>
              ${state.students.map((s) => {
                const abs = getAbsencesForStudent(s.id).length;
                return `
                  <tr style="${abs >= 3 ? 'background:#FDF2F0;' : ''}">
                    <td><strong>${escapeHtml(s.full_name)}</strong></td>
                    <td><span class="badge badge-primary">${escapeHtml(s.group_code)}</span></td>
                    <td style="text-align:center;font-weight:700;color:${abs >= 3 ? '#DD4B39' : '#333'};">${abs}</td>
                    <td>
                      <div class="inline-edit-wrap" style="width:100%;">
                        <input type="text" class="form-control m5-reason-input" data-sid="${escapeHtml(s.id)}" style="width:100%;height:27px;" value="${escapeHtml(s.reason_note || '')}" placeholder="Вкажіть причину..." />
                      </div>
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
          const st = state.students.find((x) => x.id === inp.getAttribute('data-sid'));
          if (st) st.reason_note = val;
        }
      );
    });
  }

  /* ========================================================================
   * МОДУЛЬ 5.2: МОНІТОРИНГ ТЕСТІВ СДО ТА РЕЄСТР АКАДЕМІЧНИХ БОРГІВ
   * ======================================================================== */
  function renderDebts(container) {
    if (!container) return;
    const riskStudents = state.students.filter((s) => s.has_academic_debt || getAbsencesForStudent(s.id).length >= 3);

    container.innerHTML = `
      <div class="box box-danger">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-triangle-exclamation"></i> Група ризику та реєстр академічних боргів (${riskStudents.length})</h3>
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
              ${riskStudents.length === 0 ? '<tr><td colspan="6" style="text-align:center;color:#00A65A;">Академічних боргів немає ✓</td></tr>' :
                riskStudents.map((s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.full_name)}</strong></td>
                    <td><span class="badge badge-primary">${escapeHtml(s.group_code)}</span></td>
                    <td style="text-align:center;font-weight:700;color:#DD4B39;">${getAbsencesForStudent(s.id).length}</td>
                    <td style="text-align:center;">
                      <input type="number" class="inline-input m5-tests-inp" data-sid="${escapeHtml(s.id)}" value="${s.moodle_tests_done || 0}" style="width:60px;" />
                    </td>
                    <td>
                      <input type="date" class="form-control m5-deadline-inp" data-sid="${escapeHtml(s.id)}" style="height:27px;" value="${escapeHtml(s.debt_deadline || '')}" />
                    </td>
                    <td style="text-align:center;">
                      <input type="checkbox" class="m5-liq-chk" data-sid="${escapeHtml(s.id)}" ${s.debt_liquidated ? 'checked' : ''} />
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelectorAll('.m5-tests-inp').forEach((inp) => {
      window.UXCore.bindInlineAutoSave(inp, () => ({ valid: true }), async (val) => {
        const st = state.students.find((x) => x.id === inp.getAttribute('data-sid'));
        if (st) st.moodle_tests_done = Number(val) || 0;
      });
    });

    container.querySelectorAll('.m5-liq-chk').forEach((chk) => {
      chk.addEventListener('change', () => {
        const st = state.students.find((x) => x.id === chk.getAttribute('data-sid'));
        if (st) {
          st.debt_liquidated = chk.checked;
          window.UXCore.showToast('success', 'Оновлено', `Статус ліквідації боргу для ${st.full_name} збережено.`);
        }
      });
    });
  }

  /* ========================================================================
   * МОДУЛЬ 5.3: АВТОГЕНЕРАТОР ДОКУМЕНТІВ ЗА ДСТУ 4163:2020
   * ======================================================================== */
  function renderActs(container) {
    if (!container) return;

    container.innerHTML = `
      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-file-shield"></i> Автогенератор Актів, Доповідних та Подань (ДСТУ 4163:2020)</h3>
        </div>
        <div class="box-body">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; align-items:end; margin-bottom:14px;">
            <div>
              <label>Слухач 0 курсу</label>
              <select id="act-student" class="form-control" style="width:100%;">
                ${state.students.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.full_name)} (${s.group_code})</option>`).join('')}
              </select>
            </div>
            <div>
              <label>Вид документа за ДСТУ</label>
              <select id="act-type" class="form-control" style="width:100%;">
                <option value="Акт">Акт про невідвідування занять</option>
                <option value="Доповідна записка">Доповідна записка старшого куратора</option>
                <option value="Подання">Подання на відрахування за академічну неуспішність</option>
              </select>
            </div>
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-default btn-sm" id="btn-act-word"><i class="fa-solid fa-file-word"></i> Експорт у Word (.doc)</button>
              <button type="button" class="btn btn-primary btn-sm" id="btn-act-sed"><i class="fa-solid fa-paper-plane"></i> Передати в СЕД</button>
            </div>
          </div>

          <div id="act-preview" style="border:1px solid #D2D6DE; padding:18px; background:#fff; font-family:'Times New Roman', serif; min-height:180px;"></div>
        </div>
      </div>
    `;

    const buildBody = () => {
      const st = state.students.find((x) => x.id === document.getElementById('act-student').value) || state.students[0];
      const type = document.getElementById('act-type').value;
      const absDates = getAbsencesForStudent(st.id).map(formatDateUA);

      let title = '';
      let html = '';
      if (type === 'Акт') {
        title = 'АКТ ПРО НЕВІДВІДУВАННЯ ЗАНЯТЬ';
        html = `<p>Ми, що нижче підписалися, старший студент-куратор та лінійний куратор групи <strong>${escapeHtml(st.group_code)}</strong>, склали цей акт про те, що слухач(ка) <strong>${escapeHtml(st.full_name)}</strong> був(ла) відсутній(я) на навчальних заняттях без поважних причин у такі дати: <strong>${absDates.join(', ') || 'пропусків не зафіксовано'}</strong>.</p>`;
      } else if (type === 'Доповідна записка') {
        title = 'ДОПОВІДНА ЗАПИСКА';
        html = `<p>Доводжу до Вашого відома, що слухач(ка) групи <strong>${escapeHtml(st.group_code)}</strong> <strong>${escapeHtml(st.full_name)}</strong> має систематичні порушення відвідуваності (кількість пропусків «Н»: <strong>${absDates.length}</strong>). Прошу розглянути питання про застосування заходів дисциплінарного реагування.</p>`;
      } else {
        title = 'ПОДАННЯ НА ВІДРАХУВАННЯ';
        html = `<p>У зв’язку з неліквідованою академічною заборгованістю та невиконанням індивідуального навчального плану прошу підготувати наказ про відрахування слухача(ки) групи <strong>${escapeHtml(st.group_code)}</strong> <strong>${escapeHtml(st.full_name)}</strong>.</p>`;
      }
      return { st, type, title, html };
    };

    const refreshPreview = () => {
      const data = buildBody();
      document.getElementById('act-preview').innerHTML = `<h3 style="text-align:center;margin-top:0;">${data.title}</h3>${data.html}`;
    };

    document.getElementById('act-student').addEventListener('change', refreshPreview);
    document.getElementById('act-type').addEventListener('change', refreshPreview);
    refreshPreview();

    document.getElementById('btn-act-word').addEventListener('click', () => {
      const data = buildBody();
      window.DocGenerators.exportDstuDocument({
        title: data.title,
        docNumber: `04-12/${Math.floor(100 + Math.random() * 899)}-27`,
        docDate: new Date().toISOString().slice(0, 10),
        bodyHtml: data.html,
        approverTitle: 'Завідувач Підготовчого відділення ДТЕУ',
        signerTitle: 'Старший студент-куратор'
      });
    });

    document.getElementById('btn-act-sed').addEventListener('click', () => {
      const data = buildBody();
      const newDoc = {
        id: 'doc-' + Date.now(),
        reg_index: `04-12/${Math.floor(100 + Math.random() * 899)}-27`,
        doc_date: new Date().toISOString().slice(0, 10),
        doc_type: data.type,
        title: `${data.type}: ${data.st.full_name} (${data.st.group_code})`,
        recipient: 'Завідувачу Підготовчого відділення ДТЕУ',
        signer: 'Завідувач Підготовчого відділення ДТЕУ',
        deadline: '',
        status: 'draft',
        file_url: '',
        signed_file_url: '',
        group_code: data.st.group_code
      };
      state.sedDocs.unshift(newDoc);
      window.UXCore.showToast('success', 'Передано в СЕД', `Документ ${newDoc.reg_index} створено у папці «Чернетки».`);
    });
  }

  /* ========================================================================
   * МОДУЛЬ 5.4: КАНЦЕЛЯРІЯ СЕКТОРУ (СЕД — OUTLOOK SPLIT-VIEW)
   * ======================================================================== */
  function renderSed(container) {
    if (!container) return;

    const filteredDocs = state.sedDocs.filter((d) => {
      if (state.sedFolder !== 'all' && d.status !== state.sedFolder) return false;
      if (state.sedSearch) {
        const hay = `${d.reg_index} ${d.title} ${d.recipient} ${d.signer} ${d.doc_type}`.toLowerCase();
        if (!hay.includes(state.sedSearch.toLowerCase())) return false;
      }
      return true;
    });

    const activeDoc = state.sedDocs.find((d) => d.id === state.sedSelectedDocId) || filteredDocs[0] || null;

    container.innerHTML = `
      <div class="outlook-split-view">
        <!-- ЛІВА ПАНЕЛЬ (18%): Папки -->
        <div class="outlook-folders">
          <button type="button" class="btn btn-primary btn-sm" id="btn-sed-new" style="width:100%;margin-bottom:8px;">
            <i class="fa-solid fa-plus"></i> Зареєструвати документ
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

        <!-- СЕРЕДНЯ ПАНЕЛЬ (37%): Пошук + Список карток-листів -->
        <div class="outlook-list">
          <div style="padding:8px;border-bottom:1px solid #EEE;background:#FAFAFA;">
            <input type="text" id="sed-search" class="form-control" style="width:100%;height:30px;" placeholder="Пошук: індекс, заголовок, підписант..." value="${escapeHtml(state.sedSearch)}" />
          </div>
          ${filteredDocs.length === 0 ? '<div style="padding:18px;text-align:center;color:#888;">У цій папці документів немає.</div>' :
            filteredDocs.map((d) => {
              const st = SED_STATUS_META[d.status] || SED_STATUS_META.draft;
              return `
                <div class="outlook-doc-card ${activeDoc && activeDoc.id === d.id ? 'active' : ''}" data-id="${escapeHtml(d.id)}">
                  <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin-bottom:3px;">
                    <span><strong>${escapeHtml(d.reg_index)}</strong> • ${escapeHtml(d.doc_type)}</span>
                    <span class="badge ${st.badge}" style="font-size:9.5px;">${st.label}</span>
                  </div>
                  <div style="font-weight:700;font-size:12.5px;color:#2C3E50;margin-bottom:3px;">${escapeHtml(d.title)}</div>
                  <div style="font-size:11px;color:#666;display:flex;justify-content:space-between;">
                    <span>Кому: ${escapeHtml(d.recipient)}</span>
                    <span>${d.file_url || d.signed_file_url ? '📎' : ''} ${formatDateUA(d.doc_date)}</span>
                  </div>
                </div>
              `;
            }).join('')}
        </div>

        <!-- ПРАВА ПАНЕЛЬ (45%): Reading Pane / РКК -->
        <div class="outlook-reading-pane">
          ${activeDoc ? renderSedReadingPaneHtml(activeDoc) : '<p style="color:#777;">Оберіть документ зі списку для перегляду.</p>'}
        </div>
      </div>
    `;

    container.querySelectorAll('.outlook-folder-item').forEach((el) => {
      el.addEventListener('click', () => {
        state.sedFolder = el.getAttribute('data-folder');
        renderSed(container);
      });
    });

    document.getElementById('sed-search').addEventListener('input', (e) => {
      state.sedSearch = e.target.value;
      renderSed(container);
    });

    container.querySelectorAll('.outlook-doc-card').forEach((el) => {
      el.addEventListener('click', () => {
        state.sedSelectedDocId = el.getAttribute('data-id');
        renderSed(container);
      });
    });

    document.getElementById('btn-sed-new').addEventListener('click', () => openSedCreateModal(() => renderSed(container)));

    if (activeDoc) {
      document.getElementById('sed-status-select')?.addEventListener('change', (e) => {
        const nextStatus = e.target.value;
        // Gatekeeping для переведення у статус signing
        if (nextStatus === 'signing' && (!activeDoc.file_url || !activeDoc.signer)) {
          window.UXCore.showToast('error', 'Gatekeeping', 'Для передачі на підпис обов’язково завантажте файл документа та вкажіть підписанта.');
          e.target.value = activeDoc.status;
          return;
        }
        activeDoc.status = nextStatus;
        window.UXCore.showToast('success', 'Статус оновлено', `Документ переведено у «${SED_STATUS_META[nextStatus].label}».`);
        renderSed(container);
      });

      document.getElementById('sed-upload-signed')?.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        activeDoc.signed_file_url = URL.createObjectURL(file);
        activeDoc.status = 'signed';
        window.UXCore.showToast('success', 'Підписаний скан збережено', 'Документ автоматично переведено в архів.');
        renderSed(container);
      });

      document.getElementById('btn-sed-delete')?.addEventListener('click', async () => {
        const ok = await window.UXCore.confirmAction(`Видалити документ ${activeDoc.reg_index}?`, 'Видалення із СЕД');
        if (!ok) return;
        state.sedDocs = state.sedDocs.filter((d) => d.id !== activeDoc.id);
        state.sedSelectedDocId = null;
        renderSed(container);
      });
    }
  }

  function renderSedReadingPaneHtml(d) {
    const st = SED_STATUS_META[d.status] || SED_STATUS_META.draft;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #EEE;padding-bottom:10px;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
        <div>
          <h4 style="margin:0;color:#2C3E50;">${escapeHtml(d.reg_index)} — ${escapeHtml(d.doc_type)}</h4>
          <span class="badge ${st.badge}">${st.label}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <select id="sed-status-select" class="form-control" style="height:28px;font-size:12px;">
            ${Object.entries(SED_STATUS_META).map(([k, v]) => `<option value="${k}" ${d.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}
          </select>
          <label class="btn btn-success btn-sm" style="cursor:pointer;margin:0;">
            <i class="fa-solid fa-file-signature"></i> Скан з підписом
            <input type="file" id="sed-upload-signed" accept=".pdf,.png,.jpg" style="display:none;" />
          </label>
          <button type="button" class="btn btn-danger btn-sm" id="btn-sed-delete"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>

      <h3 style="font-size:15px;margin-bottom:10px;">${escapeHtml(d.title)}</h3>
      <table class="table table-bordered" style="font-size:12px;margin-bottom:14px;">
        <tr><td style="width:140px;"><strong>Дата документа</strong></td><td>${formatDateUA(d.doc_date)}</td></tr>
        <tr><td><strong>Адресат («Кому»)</strong></td><td>${escapeHtml(d.recipient)}</td></tr>
        <tr><td><strong>На підпис</strong></td><td>${escapeHtml(d.signer)}</td></tr>
        <tr><td><strong>Контрольний термін</strong></td><td>${d.deadline ? formatDateUA(d.deadline) : '—'}</td></tr>
        <tr><td><strong>Прив’язка до групи</strong></td><td>${escapeHtml(d.group_code || '—')}</td></tr>
      </table>

      <div class="box box-primary" style="margin:0;">
        <div class="box-header"><h5 class="box-title">Прикріплені файли (Supabase Storage)</h5></div>
        <div class="box-body" style="font-size:12px;">
          ${d.file_url ? `<div><a href="${escapeHtml(d.file_url)}" target="_blank" rel="noopener">📎 Оригінал проєкту (v1)</a></div>` : '<div style="color:#888;">Проєкт файлу ще не прикріплено.</div>'}
          ${d.signed_file_url ? `<div style="margin-top:6px;"><a href="${escapeHtml(d.signed_file_url)}" target="_blank" rel="noopener" style="color:#00A65A;font-weight:700;">✓ Підписаний скан (v2)</a></div>` : ''}
        </div>
      </div>
    `;
  }

  function openSedCreateModal(onSaved) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width:620px;">
        <div class="modal-header"><h4 class="modal-title">Реєстрація службового документа в СЕД</h4><button type="button" class="modal-close">&times;</button></div>
        <form id="sed-create-form">
          <div class="modal-body" style="display:grid;gap:10px;">
            <div style="display:flex;gap:10px;">
              <div style="flex:1;"><label>Реєстр. індекс</label><input id="sc-idx" class="form-control" style="width:100%;" value="04-12/${Math.floor(100 + Math.random() * 899)}-27" /></div>
              <div style="flex:1;"><label>Дата документа</label><input id="sc-dt" type="date" class="form-control" style="width:100%;" value="${new Date().toISOString().slice(0, 10)}" /></div>
              <div style="flex:1;">
                <label>Вид (ДСТУ 4163:2020)</label>
                <select id="sc-type" class="form-control" style="width:100%;">
                  ${DSTU_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}
                </select>
              </div>
            </div>
            <div><label>Заголовок (Про що?) *</label><input id="sc-title" class="form-control" style="width:100%;" required /></div>
            <div style="display:flex;gap:10px;">
              <div style="flex:1;"><label>Адресат («Кому»)</label><input id="sc-rec" class="form-control" style="width:100%;" value="Підготовче відділення ДТЕУ" /></div>
              <div style="flex:1;"><label>На підпис *</label><input id="sc-sig" class="form-control" style="width:100%;" placeholder="Іваненко О. П." /></div>
            </div>
            <div>
              <label>Файл документа (.pdf, .docx)</label>
              <input id="sc-file" type="file" class="form-control" style="width:100%;padding-top:5px;" accept=".pdf,.doc,.docx,.xlsx,.png" />
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
            <button type="submit" class="btn btn-success btn-sm">Зареєструвати документ</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#sed-create-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fileInput = backdrop.querySelector('#sc-file');
      const fileUrl = fileInput.files[0] ? URL.createObjectURL(fileInput.files[0]) : '';
      const doc = {
        id: 'doc-' + Date.now(),
        reg_index: backdrop.querySelector('#sc-idx').value.trim(),
        doc_date: backdrop.querySelector('#sc-dt').value,
        doc_type: backdrop.querySelector('#sc-type').value,
        title: backdrop.querySelector('#sc-title').value.trim(),
        recipient: backdrop.querySelector('#sc-rec').value.trim(),
        signer: backdrop.querySelector('#sc-sig').value.trim(),
        deadline: '',
        status: 'draft',
        file_url: fileUrl,
        signed_file_url: '',
        group_code: ''
      };
      state.sedDocs.unshift(doc);
      state.sedSelectedDocId = doc.id;
      window.UXCore.showToast('success', 'Зареєстровано', `Створено картку ${doc.reg_index}`);
      close();
      if (typeof onSaved === 'function') onSaved();
    });
  }

  return {
    renderJournal,
    renderDebts,
    renderActs,
    renderSed
  };
})();
