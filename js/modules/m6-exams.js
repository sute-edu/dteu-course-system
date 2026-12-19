/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 6: Підсумкова атестація
 * Робота виключно з реальними таблицями Supabase (без демо-даних)
 * ============================================================================
 */

window.M6Exams = (function () {
  'use strict';

  const state = {
    groups: [],
    disciplines: [],
    students: [],
    sheets: [],
    grades: [],
    selectedSheetId: null,
    filterYear: '2026/2027',
    filterGroup: 'all'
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
    if (!window.db) {
      state.groups = [];
      state.disciplines = [];
      state.students = [];
      state.sheets = [];
      state.grades = [];
      return;
    }
    try {
      const [shRes, grRes, gRes, dRes, sRes] = await Promise.all([
        window.db.from('exam_sheets').select('*').order('created_at', { ascending: false }),
        window.db.from('exam_grades').select('*'),
        window.db.from('groups').select('id, code, study_form'),
        window.db.from('disciplines').select('id, code, name, credits_ects'),
        window.db.from('students').select('id, full_name, group_code, rnokpp, study_form, fourth_subject')
      ]);
      state.sheets = Array.isArray(shRes.data) ? shRes.data : [];
      state.grades = Array.isArray(grRes.data) ? grRes.data : [];
      state.groups = Array.isArray(gRes.data) ? gRes.data : [];
      state.disciplines = Array.isArray(dRes.data) ? dRes.data : [];
      state.students = Array.isArray(sRes.data) ? sRes.data : [];
    } catch (err) {
      console.warn('[M6] Supabase load warning:', err);
    }
  }

  async function renderSessionSetup(container) {
    if (!container) return;
    await ensureLoaded();

    const nextNum = String(state.sheets.length + 1).padStart(3, '0');

    container.innerHTML = `
      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-calendar-check"></i> Створення екзаменаційної відомості</h3>
        </div>
        <div class="box-body">
          <form id="m6-create-sheet-form" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px; align-items:end;">
            <div>
              <label>Реєстраційний №</label>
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
                <option value="main">Основна сесія</option>
                <option value="retake">Перескладання</option>
              </select>
            </div>
            <div>
              <label>Екзаменатор</label>
              <input id="sh-examiner" class="form-control" style="width:100%;" required />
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
                <th style="width:100px;">Дії</th>
              </tr>
            </thead>
            <tbody>
              ${state.sheets.length === 0
                ? '<tr><td colspan="9" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                : state.sheets.map((sh) => `
                  <tr>
                    <td><strong>${escapeHtml(sh.reg_number)}</strong></td>
                    <td>${escapeHtml(sh.academic_year)}</td>
                    <td><span class="badge badge-primary">${escapeHtml(sh.group_code)}</span></td>
                    <td>${escapeHtml(sh.discipline_name)}</td>
                    <td>${sh.sheet_type === 'retake' ? '<span class="badge badge-warning">Перескладання</span>' : '<span class="badge badge-default">Основна</span>'}</td>
                    <td>${escapeHtml(sh.examiner)}</td>
                    <td>${sh.exam_date ? formatDateUA(sh.exam_date) : '<span style="color:#E74A3B;">Не задано</span>'}</td>
                    <td>${sh.is_closed ? '<span class="badge badge-danger">Закрито</span>' : '<span class="badge badge-success">Активна</span>'}</td>
                    <td><button type="button" class="btn btn-primary btn-sm btn-open-sheet" data-id="${escapeHtml(sh.id)}">Відкрити</button></td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('m6-create-sheet-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const discSel = document.getElementById('sh-disc');
      const ects = Number(discSel.selectedOptions[0]?.getAttribute('data-ects')) || 4;
      const payload = {
        reg_number: document.getElementById('sh-reg').value.trim(),
        academic_year: document.getElementById('sh-year').value.trim(),
        group_code: document.getElementById('sh-group').value,
        discipline_name: discSel.value,
        credits_ects: ects,
        sheet_type: document.getElementById('sh-type').value,
        examiner: document.getElementById('sh-examiner').value.trim(),
        exam_date: null,
        is_closed: false
      };

      const { data: created, error } = await window.db.from('exam_sheets').insert(payload).select().single();
      if (error) {
        window.UXCore.showToast('error', 'Помилка створення відомості', error.message);
        return;
      }

      const groupStudents = state.students.filter((s) => s.group_code === payload.group_code);
      if (groupStudents.length > 0 && created) {
        const gradesPayload = groupStudents.map((s) => ({
          sheet_id: created.id,
          student_id: s.id,
          full_name: s.full_name,
          is_admitted: true,
          current_score: 0,
          exam_score: null,
          status_flag: null
        }));
        const { error: gErr } = await window.db.from('exam_grades').insert(gradesPayload);
        if (gErr) window.UXCore.showToast('error', 'Помилка наповнення слухачами', gErr.message);
      }

      state.selectedSheetId = created ? created.id : null;
      window.UXCore.showToast('success', 'Відомість створено', `${payload.reg_number} збережено в Supabase.`);
      renderSessionSetup(container);
    });

    container.querySelectorAll('.btn-open-sheet').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedSheetId = btn.getAttribute('data-id');
        if (typeof window.navigateTo === 'function') window.navigateTo('m6-2');
        else renderStatements(container);
      });
    });
  }

  async function renderStatements(container) {
    if (!container) return;
    await ensureLoaded();

    const activeSheet = state.sheets.find((s) => s.id === state.selectedSheetId) || state.sheets[0] || null;
    const sheetGrades = activeSheet ? state.grades.filter((g) => g.sheet_id === activeSheet.id) : [];
    const isUnlocked = Boolean(activeSheet && activeSheet.exam_date && !activeSheet.is_closed);

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group" style="flex:1;min-width:220px;">
          <label>Відомість</label>
          <select id="m6-f-sheet" class="form-control" style="width:100%;">
            ${state.sheets.map((sh) => `<option value="${escapeHtml(sh.id)}" ${activeSheet && sh.id === activeSheet.id ? 'selected' : ''}>${escapeHtml(sh.reg_number)} — ${escapeHtml(sh.group_code)} (${escapeHtml(sh.discipline_name)})</option>`).join('')}
          </select>
        </div>
        <button type="button" class="btn btn-success" id="btn-m6-select-sheet">
          <i class="fa-solid fa-check"></i> Вибрати
        </button>
      </div>

      ${activeSheet ? `
      <div class="box ${activeSheet.is_closed ? 'box-danger' : isUnlocked ? 'box-success' : 'box-warning'}">
        <div class="box-header">
          <h3 class="box-title">Відомість № <strong>${escapeHtml(activeSheet.reg_number)}</strong></h3>
          <span class="badge ${activeSheet.is_closed ? 'badge-danger' : isUnlocked ? 'badge-success' : 'badge-warning'}">
            ${activeSheet.is_closed ? 'ВІДОМІСТЬ ЗАКРИТО' : isUnlocked ? 'РОЗБЛОКОВАНО' : 'ЗАБЛОКОВАНО (ВКАЖІТЬ ДАТУ)'}
          </span>
        </div>
        <div class="box-body" style="display:flex; flex-wrap:wrap; gap:14px; align-items:flex-end; justify-content:space-between;">
          <div style="font-size:12.5px; line-height:1.55;">
            <div><strong>Група:</strong> ${escapeHtml(activeSheet.group_code)} &nbsp;|&nbsp; <strong>Кредити ЄКТС:</strong> ${activeSheet.credits_ects || 4}</div>
            <div><strong>Дисципліна:</strong> ${escapeHtml(activeSheet.discipline_name)}</div>
            <div><strong>Екзаменатор:</strong> ${escapeHtml(activeSheet.examiner)}</div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:flex-end;">
            <div class="toolbar-group">
              <label for="m6-exam-date">Дата складання *</label>
              <input type="date" id="m6-exam-date" class="form-control" value="${escapeHtml(activeSheet.exam_date || '')}" ${activeSheet.is_closed ? 'disabled' : ''} />
            </div>
            <button type="button" class="btn btn-warning" id="btn-m6-save-date" ${activeSheet.is_closed ? 'disabled' : ''}>
              <i class="fa-solid fa-floppy-disk"></i> Зберегти дату
            </button>
            ${activeSheet.is_closed ? `
              <button type="button" class="btn btn-default" id="btn-m6-print-dstu"><i class="fa-solid fa-print"></i> Друк відомості</button>
            ` : `
              <button type="button" class="btn btn-danger" id="btn-m6-close-sheet"><i class="fa-solid fa-lock"></i> Закрити відомість</button>
            `}
          </div>
        </div>
      </div>

      <div class="box box-primary" id="m6-grades-box">
        <div class="box-body" style="padding:0;">
          <div class="table-responsive">
            <table class="table table-bordered" style="font-size:12.5px;">
              <thead>
                <tr>
                  <th style="width:36px;text-align:center;">№</th>
                  <th style="min-width:210px;">ПІБ слухача</th>
                  <th style="width:95px;text-align:center;">Поточні (0–60)</th>
                  <th style="width:125px;text-align:center;">Тест НМТ (0–40)</th>
                  <th style="width:90px;text-align:center;">Всього (100)</th>
                  <th style="width:90px;text-align:center;">НМТ (100–200)</th>
                  <th style="width:80px;text-align:center;">ЄКТС</th>
                  <th style="min-width:145px;text-align:center;">Зміни</th>
                </tr>
              </thead>
              <tbody>
                ${sheetGrades.length === 0
                  ? '<tr><td colspan="8" style="text-align:center;color:#858796;padding:24px;">У цій відомості ще немає слухачів.</td></tr>'
                  : sheetGrades.map((g, idx) => {
                    const blockedByFlag = Boolean(g.status_flag);
                    return `
                      <tr>
                        <td style="text-align:center;">${idx + 1}</td>
                        <td><strong>${escapeHtml(g.full_name)}</strong></td>
                        <td style="text-align:center;">${g.current_score || 0}</td>
                        <td style="text-align:center;">
                          <input type="text" class="inline-input m6-exam-input" data-gid="${escapeHtml(g.id)}" value="${blockedByFlag ? g.status_flag : escapeHtml(g.exam_score ?? '')}" style="width:56px;height:26px;" ${!isUnlocked || blockedByFlag ? 'disabled' : ''} />
                        </td>
                        <td id="tot-${escapeHtml(g.id)}" style="text-align:center;font-weight:700;">${blockedByFlag ? g.status_flag : (g.total_100 ?? '—')}</td>
                        <td id="nmt-${escapeHtml(g.id)}" style="text-align:center;font-weight:600;color:#224ABE;">${blockedByFlag ? '—' : (g.nmt_200 ?? '—')}</td>
                        <td id="ects-${escapeHtml(g.id)}" style="text-align:center;font-weight:700;">${escapeHtml(g.ects_grade || '—')}</td>
                        <td style="text-align:center;">
                          <div class="action-triggers">
                            <button type="button" class="btn-flag btn-flag-danger btn-m6-flag" data-gate="true" data-gid="${escapeHtml(g.id)}" data-flag="Н/Я">Н/Я</button>
                            <button type="button" class="btn-flag btn-flag-warning btn-m6-flag" data-gate="true" data-gid="${escapeHtml(g.id)}" data-flag="Н/Д">Н/Д</button>
                            <button type="button" class="btn-flag btn-m6-flag" data-gate="true" data-gid="${escapeHtml(g.id)}" data-flag="CLEAR">✕</button>
                          </div>
                        </td>
                      </tr>`;
                  }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      ` : '<div class="box box-primary"><div class="box-body" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає. Створіть нову відомість у розділі «Організація сесії».</div></div>'}
    `;

    document.getElementById('btn-m6-select-sheet')?.addEventListener('click', () => {
      state.selectedSheetId = document.getElementById('m6-f-sheet').value;
      renderStatements(container);
    });

    if (!activeSheet) return;
    window.UXCore.applyGatekeeping('#m6-grades-box', isUnlocked);

    document.getElementById('btn-m6-save-date')?.addEventListener('click', async () => {
      const dateVal = document.getElementById('m6-exam-date').value;
      if (!dateVal || !window.UXCore.validateDateNotFuture(dateVal)) {
        window.UXCore.showToast('error', 'Заборона майбутньої дати', 'Виставлення оцінок за майбутню дату заборонено');
        return;
      }
      const { error } = await window.db.from('exam_sheets').update({ exam_date: dateVal }).eq('id', activeSheet.id);
      if (error) {
        window.UXCore.showToast('error', 'Помилка збереження', error.message);
        return;
      }
      activeSheet.exam_date = dateVal;
      window.UXCore.showToast('success', 'Дату збережено', 'Відомість розблоковано.');
      renderStatements(container);
    });

    document.getElementById('btn-m6-close-sheet')?.addEventListener('click', async () => {
      const ok = await window.UXCore.confirmAction(`Закрити відомість ${activeSheet.reg_number}?`, 'Фіналізація відомості');
      if (!ok) return;
      const { error } = await window.db.from('exam_sheets').update({ is_closed: true }).eq('id', activeSheet.id);
      if (error) {
        window.UXCore.showToast('error', 'Помилка закриття', error.message);
        return;
      }
      renderStatements(container);
    });

    container.querySelectorAll('.m6-exam-input').forEach((input) => {
      const gid = input.getAttribute('data-gid');
      window.UXCore.bindInlineAutoSave(
        input,
        (val) => {
          if (val === '') return { valid: true };
          const num = Number(val);
          if (Number.isNaN(num) || num < 0 || num > 40) return { valid: false, error: 'Бал має бути в діапазоні 0–40.' };
          return { valid: true };
        },
        async (val) => {
          if (!window.db) throw new Error("Немає з'єднання з Supabase");
          const g = state.grades.find((x) => x.id === gid);
          if (!g) return;
          const examVal = val === '' ? null : Number(val);
          const conv = window.UXCore.convertGrades(g.current_score || 0, examVal || 0, g.status_flag);
          const { error } = await window.db.from('exam_grades').update({
            exam_score: examVal,
            total_100: conv.total,
            nmt_200: conv.nmt,
            ects_grade: conv.ects,
            edited_by: getCurrentEditorName(),
            edited_at: new Date().toISOString()
          }).eq('id', gid);
          if (error) throw error;
          document.getElementById(`tot-${gid}`).textContent = conv.blocked ? g.status_flag : conv.total;
          document.getElementById(`nmt-${gid}`).textContent = conv.blocked ? '—' : (conv.nmt ?? '—');
          document.getElementById(`ects-${gid}`).textContent = conv.ects;
        }
      );
    });

    container.querySelectorAll('.btn-m6-flag').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!window.db) return;
        const gid = btn.getAttribute('data-gid');
        const flag = btn.getAttribute('data-flag');
        const nextFlag = flag === 'CLEAR' ? null : flag;
        const ok = await window.UXCore.confirmAction('Змінити статус рядка у відомості?', 'Підтвердження');
        if (!ok) return;
        const { error } = await window.db.from('exam_grades').update({ status_flag: nextFlag, exam_score: nextFlag ? null : undefined }).eq('id', gid);
        if (error) {
          window.UXCore.showToast('error', 'Помилка оновлення', error.message);
          return;
        }
        renderStatements(container);
      });
    });
  }

  return {
    renderSessionSetup,
    renderStatements
  };
})();
