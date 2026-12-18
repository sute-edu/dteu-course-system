/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 6: Підсумкова атестація та сесія
 * Крок 7: Модуль 6.1 (Організація сесії НМТ) та
 *         Модулі 6.2–6.3 (Екзаменаційні відомості, оцінки, НМТ/ЄКТС, QR-довідка)
 * ============================================================================
 */

window.M6Exams = (function () {
  'use strict';

  const state = {
    groups: [
      { id: 'grp-1', code: 'ПВ-01-Д', study_form: 'day' },
      { id: 'grp-2', code: 'ПВ-02-З', study_form: 'remote' }
    ],
    disciplines: [
      { id: 'd-1', code: 'ОК-01', name: 'Українська мова (підготовка до НМТ)', credits_ects: 5 },
      { id: 'd-2', code: 'ОК-02', name: 'Математика (підготовка до НМТ)', credits_ects: 5 },
      { id: 'd-3', code: 'ОК-03', name: 'Історія України (підготовка до НМТ)', credits_ects: 4 },
      { id: 'd-4', code: 'ВК-01', name: 'Іноземна мова (Англійська)', credits_ects: 4 }
    ],
    students: [
      { id: 'st-1', full_name: 'Бондар Артем Віталійович', group_code: 'ПВ-01-Д', rnokpp: '3951204831', study_form: 'day', fourth_subject: 'Іноземна мова', current_default: 52 },
      { id: 'st-2', full_name: 'Мельник Софія Ігорівна', group_code: 'ПВ-01-Д', rnokpp: '4012398452', study_form: 'day', fourth_subject: 'Іноземна мова', current_default: 44 },
      { id: 'st-3', full_name: 'Ковальчук Ігор Петрович', group_code: 'ПВ-01-Д', rnokpp: '3998123456', study_form: 'day', fourth_subject: 'Іноземна мова', current_default: 49 },
      { id: 'st-4', full_name: 'Ткаченко Максим Олегович', group_code: 'ПВ-02-З', rnokpp: '3988712345', study_form: 'remote', fourth_subject: 'Географія', current_default: 47 }
    ],
    sheets: [
      {
        id: 'sh-1',
        reg_number: 'ВІД-НМТ-001',
        academic_year: '2026/2027',
        group_code: 'ПВ-01-Д',
        discipline_name: 'Українська мова (підготовка до НМТ)',
        credits_ects: 5,
        sheet_type: 'main', // 'main' | 'retake'
        examiner: 'Петренко М. І.',
        exam_date: '', // Порожня для демонстрації Gatekeeping
        is_closed: false
      },
      {
        id: 'sh-2',
        reg_number: 'ВІД-НМТ-002',
        academic_year: '2026/2027',
        group_code: 'ПВ-02-З',
        discipline_name: 'Історія України (підготовка до НМТ)',
        credits_ects: 4,
        sheet_type: 'retake',
        examiner: 'Сидоренко О. В.',
        exam_date: '2026-12-16',
        is_closed: true
      }
    ],
    grades: [
      { id: 'eg-1', sheet_id: 'sh-1', student_id: 'st-1', full_name: 'Бондар Артем Віталійович', is_admitted: true, current_score: 52, exam_score: '', status_flag: null, total_100: 52, nmt_200: null, ects_grade: 'FX', edited_at: '', edited_by: '' },
      { id: 'eg-2', sheet_id: 'sh-1', student_id: 'st-2', full_name: 'Мельник Софія Ігорівна', is_admitted: true, current_score: 44, exam_score: '', status_flag: null, total_100: 44, nmt_200: null, ects_grade: 'FX', edited_at: '', edited_by: '' },
      { id: 'eg-3', sheet_id: 'sh-1', student_id: 'st-3', full_name: 'Ковальчук Ігор Петрович', is_admitted: true, current_score: 49, exam_score: '', status_flag: null, total_100: 49, nmt_200: null, ects_grade: 'FX', edited_at: '', edited_by: '' },
      { id: 'eg-4', sheet_id: 'sh-2', student_id: 'st-4', full_name: 'Ткаченко Максим Олегович', is_admitted: true, current_score: 47, exam_score: 36, status_flag: null, total_100: 83, nmt_200: 158, ects_grade: 'B', edited_at: '16.12.2026 14:20', edited_by: 'Ісіков Я. А.' }
    ],
    selectedSheetId: 'sh-1',
    filterYear: '2026/2027',
    filterGroup: 'all',
    filterDisc: 'all'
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

  function getCurrentEditorName() {
    const role = window.SYSTEM_ROLES && window.SYSTEM_ROLES[window.currentRole];
    return role ? role.userName : 'Ісіков Я. А.';
  }

  async function ensureLoaded() {
    if (!window.db) return;
    try {
      const [shRes, grRes, gRes, dRes, sRes] = await Promise.all([
        window.db.from('exam_sheets').select('*'),
        window.db.from('exam_grades').select('*'),
        window.db.from('groups').select('id, code, study_form'),
        window.db.from('disciplines').select('id, code, name, credits_ects'),
        window.db.from('students').select('id, full_name, group_code, rnokpp, study_form, fourth_subject')
      ]);
      if (Array.isArray(shRes.data) && shRes.data.length) state.sheets = shRes.data;
      if (Array.isArray(grRes.data) && grRes.data.length) state.grades = grRes.data;
      if (Array.isArray(gRes.data) && gRes.data.length) state.groups = gRes.data;
      if (Array.isArray(dRes.data) && dRes.data.length) state.disciplines = dRes.data;
      if (Array.isArray(sRes.data) && sRes.data.length) state.students = sRes.data;
    } catch (err) {
      console.warn('[M6] Supabase load warning:', err);
    }
  }

  /* ========================================================================
   * МОДУЛЬ 6.1: ОРГАНІЗАЦІЯ ТА ПЛАНУВАННЯ СЕСІЇ (СТВОРЕННЯ ВІДОМОСТЕЙ)
   * ======================================================================== */
  async function renderSessionSetup(container) {
    if (!container) return;
    await ensureLoaded();

    const nextNum = String(state.sheets.length + 1).padStart(3, '0');

    container.innerHTML = `
      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-calendar-check"></i> Створення екзаменаційної відомості (Формат НМТ)</h3>
        </div>
        <div class="box-body">
          <form id="m6-create-sheet-form" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; align-items:end;">
            <div>
              <label>Реєстраційний № (авто)</label>
              <input id="sh-reg" class="form-control" style="width:100%;" value="ВІД-НМТ-${nextNum}" required />
            </div>
            <div>
              <label>Навчальний рік</label>
              <input id="sh-year" class="form-control" style="width:100%;" value="2026/2027" required />
            </div>
            <div>
              <label>Група нульового курсу</label>
              <select id="sh-group" class="form-control" style="width:100%;">
                ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}">${escapeHtml(g.code)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label>Дисципліна</label>
              <select id="sh-disc" class="form-control" style="width:100%;">
                ${state.disciplines.map((d) => `<option value="${escapeHtml(d.name)}" data-ects="${d.credits_ects || 4}">${escapeHtml(d.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <label>Тип відомості</label>
              <select id="sh-type" class="form-control" style="width:100%;">
                <option value="main">Основна сесія (НМТ)</option>
                <option value="retake">Перескладання / Ліквідація боргу</option>
              </select>
            </div>
            <div>
              <label>Екзаменатор (викладач)</label>
              <input id="sh-examiner" class="form-control" style="width:100%;" value="Петренко М. І." required />
            </div>
            <button type="submit" class="btn btn-success">
              <i class="fa-solid fa-plus"></i> Створити відомість
            </button>
          </form>
        </div>
      </div>

      <div class="box box-success">
        <div class="box-header">
          <h3 class="box-title">Журнал екзаменаційних відомостей (${state.sheets.length})</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead>
              <tr>
                <th>Реєстр. №</th>
                <th>Рік</th>
                <th>Група</th>
                <th>Дисципліна</th>
                <th>Тип</th>
                <th>Екзаменатор</th>
                <th>Дата складання</th>
                <th>Статус</th>
                <th style="width:110px;">Дії</th>
              </tr>
            </thead>
            <tbody>
              ${state.sheets.map((sh) => `
                <tr>
                  <td><strong>${escapeHtml(sh.reg_number)}</strong></td>
                  <td>${escapeHtml(sh.academic_year)}</td>
                  <td><span class="badge badge-primary">${escapeHtml(sh.group_code)}</span></td>
                  <td>${escapeHtml(sh.discipline_name)}</td>
                  <td>${sh.sheet_type === 'retake' ? '<span class="badge badge-warning">Перескладання</span>' : '<span class="badge badge-default">Основна</span>'}</td>
                  <td>${escapeHtml(sh.examiner)}</td>
                  <td>${sh.exam_date ? formatDateUA(sh.exam_date) : '<span style="color:#DD4B39;">Не задано</span>'}</td>
                  <td>${sh.is_closed ? '<span class="badge badge-danger">Закрито</span>' : '<span class="badge badge-success">Активна</span>'}</td>
                  <td>
                    <button type="button" class="btn btn-primary btn-sm btn-open-sheet" data-id="${escapeHtml(sh.id)}">
                      Відкрити
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('m6-create-sheet-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const discSel = document.getElementById('sh-disc');
      const ects = Number(discSel.selectedOptions[0]?.getAttribute('data-ects')) || 4;
      const newSheet = {
        id: 'sh-' + Date.now(),
        reg_number: document.getElementById('sh-reg').value.trim(),
        academic_year: document.getElementById('sh-year').value.trim(),
        group_code: document.getElementById('sh-group').value,
        discipline_name: discSel.value,
        credits_ects: ects,
        sheet_type: document.getElementById('sh-type').value,
        examiner: document.getElementById('sh-examiner').value.trim(),
        exam_date: '',
        is_closed: false
      };

      state.sheets.unshift(newSheet);

      // Автоматичне наповнення exam_grades слухачами обраної групи
      const groupStudents = state.students.filter((s) => s.group_code === newSheet.group_code);
      const newGrades = groupStudents.map((s, idx) => {
        const curr = Number(s.current_default) || 45;
        const conv = window.UXCore.convertGrades(curr, 0, null);
        return {
          id: `eg-${Date.now()}-${idx}`,
          sheet_id: newSheet.id,
          student_id: s.id,
          full_name: s.full_name,
          is_admitted: true,
          current_score: curr,
          exam_score: '',
          status_flag: null,
          total_100: conv.total,
          nmt_200: conv.nmt,
          ects_grade: conv.ects,
          edited_at: '',
          edited_by: ''
        };
      });
      state.grades.push(...newGrades);

      if (window.db) {
        try {
          await window.db.from('exam_sheets').insert(newSheet);
          if (newGrades.length) await window.db.from('exam_grades').insert(newGrades);
        } catch (err) {
          console.warn('[M6] insert sheet:', err);
        }
      }

      state.selectedSheetId = newSheet.id;
      window.UXCore.showToast('success', 'Відомість створено', `${newSheet.reg_number} наповнено ${newGrades.length} слухачами групи ${newSheet.group_code}.`);
      renderSessionSetup(container);
    });

    container.querySelectorAll('.btn-open-sheet').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedSheetId = btn.getAttribute('data-id');
        if (typeof window.navigateTo === 'function') {
          window.navigateTo('m6-2');
        } else {
          renderStatements(container);
        }
      });
    });
  }

  /* ========================================================================
   * МОДУЛІ 6.2–6.3: ЕКЗАМЕНАЦІЙНА ВІДОМІСТЬ (GATEKEEPING + AUTO-SAVE)
   * ======================================================================== */
  async function renderStatements(container) {
    if (!container) return;
    await ensureLoaded();

    const activeSheet = state.sheets.find((s) => s.id === state.selectedSheetId) || state.sheets[0];
    const sheetGrades = activeSheet ? state.grades.filter((g) => g.sheet_id === activeSheet.id) : [];
    const isUnlocked = Boolean(activeSheet && activeSheet.exam_date && !activeSheet.is_closed);

    container.innerHTML = `
      <!-- Панель фільтрації (Toolbar) -->
      <div class="toolbar">
        <div class="toolbar-group">
          <label>Навчальний рік</label>
          <select id="m6-f-year" class="form-control">
            <option value="2026/2027">2026/2027</option>
          </select>
        </div>
        <div class="toolbar-group">
          <label>Група</label>
          <select id="m6-f-group" class="form-control">
            <option value="all" ${state.filterGroup === 'all' ? 'selected' : ''}>Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.filterGroup === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>
        <div class="toolbar-group" style="flex:1;min-width:200px;">
          <label>Відомість</label>
          <select id="m6-f-sheet" class="form-control" style="width:100%;">
            ${state.sheets.map((sh) => `<option value="${escapeHtml(sh.id)}" ${activeSheet && sh.id === activeSheet.id ? 'selected' : ''}>${escapeHtml(sh.reg_number)} — ${escapeHtml(sh.group_code)} (${escapeHtml(sh.discipline_name)})</option>`).join('')}
          </select>
        </div>
        <button type="button" class="btn btn-success" id="btn-m6-select-sheet">
          <i class="fa-solid fa-check"></i> Вибрати
        </button>
        <button type="button" class="btn btn-default" id="btn-m6-quick-select">
          <i class="fa-solid fa-bolt"></i> Швидкий вибір
        </button>
      </div>

      ${activeSheet ? `
      <!-- Шапка документа та Gatekeeping (Дата складання) -->
      <div class="box ${activeSheet.is_closed ? 'box-danger' : isUnlocked ? 'box-success' : 'box-warning'}">
        <div class="box-header">
          <h3 class="box-title">
            <i class="fa-solid fa-file-signature"></i>
            Відомість № <strong>${escapeHtml(activeSheet.reg_number)}</strong>
            (${activeSheet.sheet_type === 'retake' ? 'Перескладання' : 'Основна сесія НМТ'})
          </h3>
          <span class="badge ${activeSheet.is_closed ? 'badge-danger' : isUnlocked ? 'badge-success' : 'badge-warning'}">
            ${activeSheet.is_closed ? 'ВІДОМІСТЬ ЗАКРИТО' : isUnlocked ? 'РОЗБЛОКОВАНО ДЛЯ ВВЕДЕННЯ БАЛІВ' : 'ЗАБЛОКОВАНО (ВКАЖІТЬ ДАТУ СКЛАДАННЯ)'}
          </span>
        </div>
        <div class="box-body" style="display:flex; flex-wrap:wrap; gap:14px; align-items:flex-end; justify-content:space-between;">
          <div style="font-size:12.5px; line-height:1.55;">
            <div><strong>Група:</strong> ${escapeHtml(activeSheet.group_code)} &nbsp;|&nbsp; <strong>Кредити ЄКТС:</strong> ${activeSheet.credits_ects || 4} &nbsp;|&nbsp; <strong>Макс. бал:</strong> 100</div>
            <div><strong>Дисципліна:</strong> ${escapeHtml(activeSheet.discipline_name)}</div>
            <div><strong>Викладач (екзаменатор):</strong> ${escapeHtml(activeSheet.examiner)}</div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:flex-end;">
            <div class="toolbar-group">
              <label for="m6-exam-date">Дата складання *</label>
              <input
                type="date"
                id="m6-exam-date"
                class="form-control"
                value="${escapeHtml(activeSheet.exam_date || '')}"
                ${activeSheet.is_closed ? 'disabled' : ''}
              />
            </div>
            <button type="button" class="btn btn-warning" id="btn-m6-save-date" ${activeSheet.is_closed ? 'disabled' : ''}>
              <i class="fa-solid fa-floppy-disk"></i> Зберегти дату
            </button>

            ${activeSheet.is_closed ? `
              <button type="button" class="btn btn-default" id="btn-m6-print-dstu">
                <i class="fa-solid fa-print"></i> Друк відомості (ДСТУ 4163:2020)
              </button>
              ${window.currentRole === 'senior_curator' ? `
                <button type="button" class="btn btn-warning btn-sm" id="btn-m6-reopen">
                  <i class="fa-solid fa-unlock"></i> Екстрене розблокування
                </button>
              ` : ''}
            ` : `
              <button type="button" class="btn btn-danger" id="btn-m6-close-sheet">
                <i class="fa-solid fa-lock"></i> Закрити відомість
              </button>
            `}
          </div>
        </div>
      </div>

      <!-- Інтерактивна таблиця відомості (table-bordered) -->
      <div class="box box-primary" id="m6-grades-box">
        <div class="box-body" style="padding:0;">
          <div class="table-responsive">
            <table class="table table-bordered" id="m6-grades-table" style="font-size:12.5px;">
              <thead>
                <tr>
                  <th style="width:36px;text-align:center;">№</th>
                  <th style="min-width:210px;">ПІБ слухача</th>
                  <th style="width:95px;text-align:center;">Поточні<br>(0–60)</th>
                  <th style="width:125px;text-align:center;">Тест НМТ<br>(0–40)</th>
                  <th style="width:90px;text-align:center;">Всього<br>(100-бальна)</th>
                  <th style="width:90px;text-align:center;">Бал НМТ<br>(100–200)</th>
                  <th style="width:80px;text-align:center;">ЄКТС<br>(A–F)</th>
                  <th style="width:120px;text-align:center;">Дата редаг.</th>
                  <th style="width:110px;">Змінив</th>
                  <th style="min-width:145px;text-align:center;">Зміни</th>
                </tr>
              </thead>
              <tbody id="m6-grades-tbody">
                ${sheetGrades.map((g, idx) => renderGradeRowHtml(g, idx, isUnlocked, activeSheet.is_closed)).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      ` : '<div class="box box-primary"><div class="box-body">Відомості відсутні. Створіть нову відомість у Модулі 6.1.</div></div>'}
    `;

    // Події Toolbar
    document.getElementById('btn-m6-select-sheet')?.addEventListener('click', () => {
      state.selectedSheetId = document.getElementById('m6-f-sheet').value;
      renderStatements(container);
    });

    document.getElementById('btn-m6-quick-select')?.addEventListener('click', () => {
      openQuickSelectModal(() => renderStatements(container));
    });

    if (!activeSheet) return;

    // Gatekeeping: застосування стану блокування до таблиці
    window.UXCore.applyGatekeeping('#m6-grades-box', isUnlocked);

    // Жовта кнопка «Зберегти дату»
    document.getElementById('btn-m6-save-date')?.addEventListener('click', async () => {
      const dateVal = document.getElementById('m6-exam-date').value;
      if (!dateVal) {
        window.UXCore.showToast('warning', 'Не вказано дату', 'Оберіть дату проведення тестування НМТ.');
        return;
      }
      if (!window.UXCore.validateDateNotFuture(dateVal)) {
        window.UXCore.showToast('error', 'Заборона майбутньої дати', 'Виставлення оцінок за майбутню дату заборонено');
        return;
      }
      activeSheet.exam_date = dateVal;
      if (window.db) {
        await window.db.from('exam_sheets').update({ exam_date: dateVal }).eq('id', activeSheet.id);
      }
      window.UXCore.showToast('success', 'Дату збережено', `Відомість ${activeSheet.reg_number} розблоковано для внесення балів.`);
      renderStatements(container);
    });

    // Червона кнопка «Закрити відомість»
    document.getElementById('btn-m6-close-sheet')?.addEventListener('click', async () => {
      const incomplete = sheetGrades.filter((g) => !g.status_flag && (g.exam_score === '' || g.exam_score === null || g.exam_score === undefined));
      if (incomplete.length > 0) {
        window.UXCore.showToast('error', 'Не всі оцінки виставлено', `Не заповнено рядків: ${incomplete.length}. Введіть бал або встановіть Н/Я / Н/Д.`);
        return;
      }
      const ok = await window.UXCore.confirmAction(
        `Закрити відомість ${activeSheet.reg_number}? Після закриття оцінки буде зафіксовано, а Академічні довідки з QR-кодом стануть доступними.`,
        'Фіналізація відомості'
      );
      if (!ok) return;
      activeSheet.is_closed = true;
      if (window.db) {
        await window.db.from('exam_sheets').update({ is_closed: true }).eq('id', activeSheet.id);
      }
      window.UXCore.showToast('success', 'Відомість закрито ✓', 'Доступні друк за ДСТУ 4163:2020 та Академічні довідки (QR).');
      renderStatements(container);
    });

    // Екстрене розблокування для senior_curator
    document.getElementById('btn-m6-reopen')?.addEventListener('click', async () => {
      const ok = await window.UXCore.confirmAction('Розблокувати закриту відомість (повноваження Старшого студента-куратора)?', 'Екстрене розблокування');
      if (!ok) return;
      activeSheet.is_closed = false;
      renderStatements(container);
    });

    // Друк відомості (ДСТУ 4163:2020)
    document.getElementById('btn-m6-print-dstu')?.addEventListener('click', () => {
      const rowsHtml = sheetGrades.map((g, i) => `
        <tr>
          <td style="border:1px solid #000;padding:4px;text-align:center;">${i + 1}</td>
          <td style="border:1px solid #000;padding:4px;">${escapeHtml(g.full_name)}</td>
          <td style="border:1px solid #000;padding:4px;text-align:center;">${g.current_score}</td>
          <td style="border:1px solid #000;padding:4px;text-align:center;">${g.status_flag || g.exam_score}</td>
          <td style="border:1px solid #000;padding:4px;text-align:center;"><strong>${g.status_flag || g.total_100}</strong></td>
          <td style="border:1px solid #000;padding:4px;text-align:center;">${g.status_flag ? '—' : (g.nmt_200 ?? '—')}</td>
          <td style="border:1px solid #000;padding:4px;text-align:center;">${escapeHtml(g.ects_grade)}</td>
        </tr>`).join('');
      window.DocGenerators.exportDstuDocument({
        title: `ЕКЗАМЕНАЦІЙНА ВІДОМІСТЬ № ${activeSheet.reg_number}`,
        docNumber: activeSheet.reg_number,
        docDate: activeSheet.exam_date,
        approverTitle: 'Завідувач Підготовчого відділення ДТЕУ',
        signerTitle: `Екзаменатор: ${activeSheet.examiner}`,
        bodyHtml: `
          <p>Група: <strong>${escapeHtml(activeSheet.group_code)}</strong> | Дисципліна: <strong>${escapeHtml(activeSheet.discipline_name)}</strong> | Кредити ЄКТС: <strong>${activeSheet.credits_ects}</strong></p>
          <table style="width:100%;border-collapse:collapse;font-size:10pt;">
            <thead><tr style="background:#f2f2f2;"><th style="border:1px solid #000;padding:4px;">№</th><th style="border:1px solid #000;padding:4px;">ПІБ</th><th style="border:1px solid #000;padding:4px;">Поточ.</th><th style="border:1px solid #000;padding:4px;">НМТ (0–40)</th><th style="border:1px solid #000;padding:4px;">100-бал.</th><th style="border:1px solid #000;padding:4px;">НМТ 200</th><th style="border:1px solid #000;padding:4px;">ЄКТС</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>`
      });
    });

    // Інлайн-автозбереження (onBlur) для полів Тест НМТ (0–40)
    container.querySelectorAll('.m6-exam-input').forEach((input) => {
      const gid = input.getAttribute('data-gid');
      const editedEl = document.getElementById(`ed-at-${gid}`);
      window.UXCore.bindInlineAutoSave(
        input,
        (val) => {
          if (val === '') return { valid: true };
          const num = Number(val);
          if (Number.isNaN(num) || num < 0 || num > 40) {
            return { valid: false, error: 'Бал за тест НМТ має бути в діапазоні від 0 до 40.' };
          }
          return { valid: true };
        },
        async (val) => {
          const g = state.grades.find((x) => x.id === gid);
          if (!g) return;
          const examVal = val === '' ? '' : Number(val);
          g.exam_score = examVal;
          const conv = window.UXCore.convertGrades(g.current_score, examVal, g.status_flag);
          g.total_100 = conv.total;
          g.nmt_200 = conv.nmt;
          g.ects_grade = conv.ects;
          g.edited_by = getCurrentEditorName();
          const nowStr = new Date().toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
          g.edited_at = nowStr;

          document.getElementById(`tot-${gid}`).textContent = conv.blocked ? g.status_flag : conv.total;
          document.getElementById(`nmt-${gid}`).textContent = conv.blocked ? '—' : (conv.nmt ?? '—');
          document.getElementById(`ects-${gid}`).textContent = conv.ects;
          document.getElementById(`ed-by-${gid}`).textContent = g.edited_by;

          if (window.db) {
            await window.db.from('exam_grades').update({
              exam_score: examVal === '' ? null : examVal,
              edited_at: new Date().toISOString()
            }).eq('id', gid);
          }
          return { editedAt: nowStr };
        },
        editedEl
      );
    });

    // Тригери статусів: Н/Я, Н/Д, ✕
    container.querySelectorAll('.btn-m6-flag').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const gid = btn.getAttribute('data-gid');
        const flag = btn.getAttribute('data-flag'); // 'Н/Я' | 'Н/Д' | 'CLEAR'
        const g = state.grades.find((x) => x.id === gid);
        if (!g) return;

        const msg = flag === 'Н/Я'
          ? `Зафіксувати неявку (Н/Я) для слухача ${g.full_name}?`
          : flag === 'Н/Д'
            ? `Зафіксувати недопуск (Н/Д) для слухача ${g.full_name}?`
            : `Скинути статус ${g.status_flag} для слухача ${g.full_name} та розблокувати введення балів?`;

        const ok = await window.UXCore.confirmAction(msg, 'Зміна статусу в відомості');
        if (!ok) return;

        g.status_flag = flag === 'CLEAR' ? null : flag;
        if (g.status_flag) g.exam_score = '';
        const conv = window.UXCore.convertGrades(g.current_score, g.exam_score, g.status_flag);
        g.total_100 = conv.total;
        g.nmt_200 = conv.nmt;
        g.ects_grade = conv.ects;
        g.edited_by = getCurrentEditorName();
        g.edited_at = new Date().toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

        window.UXCore.showToast(
          flag === 'CLEAR' ? 'info' : 'warning',
          flag === 'CLEAR' ? 'Статус скинуто' : `Встановлено ${flag}`,
          flag === 'Н/Я' ? `${g.full_name} додано до реєстру академборгів.` : `Рядок ${g.full_name} оновлено.`
        );
        renderStatements(container);
      });
    });

    // Кнопка «Академічна довідка (QR)»
    container.querySelectorAll('.btn-m6-cert').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.getAttribute('data-sid');
        const st = state.students.find((s) => s.id === sid) || { id: sid, full_name: 'Слухач ДТЕУ', group_code: activeSheet.group_code };
        window.DocGenerators.generateAcademicCertificate(st);
      });
    });
  }

  function renderGradeRowHtml(g, idx, isUnlocked, isClosed) {
    const blockedByFlag = Boolean(g.status_flag);
    const inputDisabled = !isUnlocked || blockedByFlag;
    return `
      <tr style="${blockedByFlag ? 'background:#FEF8EC;' : ''}">
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${escapeHtml(g.full_name)}</strong></td>
        <td style="text-align:center;">${g.current_score}</td>
        <td style="text-align:center;">
          <div class="inline-edit-wrap">
            <input
              type="text"
              class="inline-input m6-exam-input"
              data-gid="${escapeHtml(g.id)}"
              value="${blockedByFlag ? g.status_flag : escapeHtml(g.exam_score)}"
              style="width:56px;height:26px;"
              ${inputDisabled ? 'disabled' : ''}
            />
          </div>
        </td>
        <td id="tot-${escapeHtml(g.id)}" style="text-align:center;font-weight:700;">${blockedByFlag ? g.status_flag : (g.total_100 ?? '—')}</td>
        <td id="nmt-${escapeHtml(g.id)}" style="text-align:center;font-weight:600;color:#224ABE;">${blockedByFlag ? '—' : (g.nmt_200 ?? '—')}</td>
        <td id="ects-${escapeHtml(g.id)}" style="text-align:center;font-weight:700;">${escapeHtml(g.ects_grade || '—')}</td>
        <td id="ed-at-${escapeHtml(g.id)}" style="text-align:center;font-size:11px;color:#555;">${escapeHtml(g.edited_at || '—')}</td>
        <td id="ed-by-${escapeHtml(g.id)}" style="font-size:11px;color:#555;">${escapeHtml(g.edited_by || '—')}</td>
        <td style="text-align:center;">
          <div class="action-triggers">
            ${isClosed ? `
              <button type="button" class="btn btn-primary btn-sm btn-m6-cert" data-sid="${escapeHtml(g.student_id)}">
                <i class="fa-solid fa-qrcode"></i> Академічна довідка (QR)
              </button>
            ` : `
              <button type="button" class="btn-flag btn-flag-danger btn-m6-flag" data-gate="true" data-gid="${escapeHtml(g.id)}" data-flag="Н/Я" title="Не з’явився">Н/Я</button>
              <button type="button" class="btn-flag btn-flag-warning btn-m6-flag" data-gate="true" data-gid="${escapeHtml(g.id)}" data-flag="Н/Д" title="Не допущений">Н/Д</button>
              <button type="button" class="btn-flag btn-m6-flag" data-gate="true" data-gid="${escapeHtml(g.id)}" data-flag="CLEAR" title="Скинути статус">✕</button>
            `}
          </div>
        </td>
      </tr>
    `;
  }

  /* ------------------------------------------------------------------------
   * Модальне вікно «Швидкий вибір відомостей» (2 вкладки .nav-tabs)
   * ------------------------------------------------------------------------ */
  function openQuickSelectModal(onPicked) {
    const activeList = state.sheets.filter((s) => !s.is_closed);
    let modalTab = 'active';
    let previewSheetId = activeList[0]?.id || state.sheets[0]?.id || null;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const renderModalBody = () => {
      const previewGrades = state.grades.filter((g) => g.sheet_id === previewSheetId);
      backdrop.innerHTML = `
        <div class="modal-dialog" style="max-width:780px;">
          <div class="modal-header">
            <h4 class="modal-title"><i class="fa-solid fa-bolt"></i> Швидкий вибір відомостей</h4>
            <button type="button" class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <ul class="nav-tabs">
              <li class="${modalTab === 'active' ? 'active' : ''}"><a href="javascript:void(0)" data-mtab="active">Активні (незакриті) відомості (${activeList.length})</a></li>
              <li class="${modalTab === 'preview' ? 'active' : ''}"><a href="javascript:void(0)" data-mtab="preview">Попередній список слухачів у відомості</a></li>
            </ul>
            ${modalTab === 'active' ? `
              <table class="table table-bordered" style="font-size:12px;">
                <thead><tr><th>№ відомості</th><th>Група</th><th>Дисципліна</th><th>Екзаменатор</th><th style="width:90px;text-align:center;">Дія</th></tr></thead>
                <tbody>
                  ${activeList.length === 0 ? '<tr><td colspan="5" style="text-align:center;color:#888;">Активних відомостей немає.</td></tr>' :
                    activeList.map((sh) => `
                      <tr>
                        <td><strong>${escapeHtml(sh.reg_number)}</strong></td>
                        <td><span class="badge badge-primary">${escapeHtml(sh.group_code)}</span></td>
                        <td>${escapeHtml(sh.discipline_name)}</td>
                        <td>${escapeHtml(sh.examiner)}</td>
                        <td style="text-align:center;">
                          <button type="button" class="btn btn-primary btn-sm btn-qs-pick" data-id="${escapeHtml(sh.id)}">Вибрати</button>
                        </td>
                      </tr>
                    `).join('')}
                </tbody>
              </table>
            ` : `
              <table class="table table-bordered" style="font-size:12px;">
                <thead><tr><th>№</th><th>ПІБ слухача</th><th>Поточні бали</th><th>Статус</th></tr></thead>
                <tbody>
                  ${previewGrades.map((g, i) => `
                    <tr>
                      <td>${i + 1}</td>
                      <td>${escapeHtml(g.full_name)}</td>
                      <td>${g.current_score}</td>
                      <td>${g.status_flag || 'Допущено'}</td>
                    </tr>`).join('')}
                </tbody>
              </table>
            `}
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default btn-sm modal-cancel">Закрити</button>
          </div>
        </div>
      `;

      backdrop.querySelector('.modal-close').addEventListener('click', () => backdrop.remove());
      backdrop.querySelector('.modal-cancel').addEventListener('click', () => backdrop.remove());
      backdrop.querySelectorAll('a[data-mtab]').forEach((a) => {
        a.addEventListener('click', () => {
          modalTab = a.getAttribute('data-mtab');
          renderModalBody();
        });
      });
      backdrop.querySelectorAll('.btn-qs-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.selectedSheetId = btn.getAttribute('data-id');
          backdrop.remove();
          if (typeof onPicked === 'function') onPicked();
        });
      });
    };

    document.body.appendChild(backdrop);
    renderModalBody();
  }

  return {
    renderSessionSetup,
    renderStatements
  };
})();
