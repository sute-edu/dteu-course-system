/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 4: Навчальні плани, СДО та Розклад
 * Крок 6: Модуль 4.1 (Дисципліни та НП 0 курсу),
 *         Модуль 4.2 (ІНП та синхронізація СДО Moodle),
 *         Модуль 4.3 (Диспетчер розкладу та кураторських годин)
 * ============================================================================
 */

window.M4Curriculum = (function () {
  'use strict';

  const state = {
    disciplines: [],
    groups: [],
    students: [],
    plans: [], // individual_plans
    schedule: [],
    selectedDisciplineId: null,
    selectedGroupCode: 'ПВ-01-Д'
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getDemoData() {
    const disciplines = [
      {
        id: 'd-1', code: 'ОК-01', name: 'Українська мова (підготовка до НМТ)',
        department: 'Кафедра української мови та літератури', credits_ects: 5,
        lectures: 40, practicals: 60, self_study: 50, control_form: 'Тестування НМТ',
        is_mandatory: true, moodle_course_id: 'PV-UKR-27', moodle_url: 'https://moodle.dteu.edu.ua/course/view.php?id=101'
      },
      {
        id: 'd-2', code: 'ОК-02', name: 'Математика (підготовка до НМТ)',
        department: 'Кафедра вищої математики', credits_ects: 5,
        lectures: 40, practicals: 60, self_study: 50, control_form: 'Тестування НМТ',
        is_mandatory: true, moodle_course_id: 'PV-MATH-27', moodle_url: 'https://moodle.dteu.edu.ua/course/view.php?id=102'
      },
      {
        id: 'd-3', code: 'ОК-03', name: 'Історія України (підготовка до НМТ)',
        department: 'Кафедра філософії, соціології та історії', credits_ects: 4,
        lectures: 30, practicals: 40, self_study: 50, control_form: 'Тестування НМТ',
        is_mandatory: true, moodle_course_id: 'PV-HIST-27', moodle_url: 'https://moodle.dteu.edu.ua/course/view.php?id=103'
      },
      {
        id: 'd-4', code: 'ВК-01', name: 'Іноземна мова (Англійська)',
        department: 'Кафедра іноземної філології', credits_ects: 4,
        lectures: 20, practicals: 50, self_study: 50, control_form: 'Тестування НМТ',
        is_mandatory: false, moodle_course_id: 'PV-ENG-27', moodle_url: 'https://moodle.dteu.edu.ua/course/view.php?id=104'
      }
    ];
    const groups = [
      { id: 'grp-1', code: 'ПВ-01-Д', study_form: 'day' },
      { id: 'grp-2', code: 'ПВ-02-З', study_form: 'remote' }
    ];
    const students = [
      { id: 'st-1', full_name: 'Бондар Артем Віталійович', group_code: 'ПВ-01-Д', fourth_subject: 'Іноземна мова' },
      { id: 'st-2', full_name: 'Мельник Софія Ігорівна', group_code: 'ПВ-01-Д', fourth_subject: 'Іноземна мова' },
      { id: 'st-3', full_name: 'Ткаченко Максим Олегович', group_code: 'ПВ-02-З', fourth_subject: 'Географія' }
    ];
    const plans = [
      { id: 'ip-1', student_id: 'st-1', group_code: 'ПВ-01-Д', subjects: ['Українська мова', 'Математика', 'Історія України', 'Іноземна мова'], moodle_login: 'a.bondar@pv.dteu.edu.ua', moodle_pass: 'Pv#2027aB' },
      { id: 'ip-2', student_id: 'st-2', group_code: 'ПВ-01-Д', subjects: ['Українська мова', 'Математика', 'Історія України', 'Іноземна мова'], moodle_login: 's.melnyk@pv.dteu.edu.ua', moodle_pass: 'Pv#2027sM' }
    ];
    const schedule = [
      { id: 'sc-1', group_code: 'ПВ-01-Д', lesson_date: '2026-12-21', pair_no: 1, discipline_name: 'Українська мова', is_curator_hour: false, room_or_link: 'Ауд. Б-204', teacher_name: 'Петренко М. І.' },
      { id: 'sc-2', group_code: 'ПВ-01-Д', lesson_date: '2026-12-21', pair_no: 2, discipline_name: 'Обов’язкова кураторська година', is_curator_hour: true, room_or_link: 'Ауд. Б-204', teacher_name: 'Ісіков Я. А.' }
    ];
    return { disciplines, groups, students, plans, schedule };
  }

  async function ensureLoaded() {
    if (window.db) {
      try {
        const [dRes, gRes, sRes, ipRes, scRes] = await Promise.all([
          window.db.from('disciplines').select('*'),
          window.db.from('groups').select('id, code, study_form'),
          window.db.from('students').select('id, full_name, group_code, fourth_subject'),
          window.db.from('individual_plans').select('*'),
          window.db.from('schedule').select('*')
        ]);
        if (Array.isArray(dRes.data) && dRes.data.length) state.disciplines = dRes.data;
        if (Array.isArray(gRes.data) && gRes.data.length) state.groups = gRes.data;
        if (Array.isArray(sRes.data) && sRes.data.length) state.students = sRes.data;
        if (Array.isArray(ipRes.data) && ipRes.data.length) state.plans = ipRes.data;
        if (Array.isArray(scRes.data) && scRes.data.length) state.schedule = scRes.data;
      } catch (err) {
        console.warn('[M4] Supabase load warning:', err);
      }
    }
    if (state.disciplines.length === 0) {
      const demo = getDemoData();
      state.disciplines = demo.disciplines;
      if (state.groups.length === 0) state.groups = demo.groups;
      if (state.students.length === 0) state.students = demo.students;
      if (state.plans.length === 0) state.plans = demo.plans;
      if (state.schedule.length === 0) state.schedule = demo.schedule;
    }
  }

  /* ========================================================================
   * МОДУЛЬ 4.1: КОНСТРУКТОР ДИСЦИПЛІН НП 0 КУРСУ (Master-Detail 35% / 65%)
   * ======================================================================== */
  async function renderPlans(container) {
    if (!container) return;
    await ensureLoaded();
    const sel = state.disciplines.find((d) => d.id === state.selectedDisciplineId) || {
      id: null, code: '', name: '', department: '', credits_ects: 4,
      lectures: 20, practicals: 50, self_study: 50, control_form: 'Тестування НМТ',
      is_mandatory: true, moodle_course_id: '', moodle_url: ''
    };

    const sumCredits = state.disciplines.reduce((acc, d) => acc + (Number(d.credits_ects) || 0), 0);
    const sumL = state.disciplines.reduce((acc, d) => acc + (Number(d.lectures) || 0), 0);
    const sumP = state.disciplines.reduce((acc, d) => acc + (Number(d.practicals) || 0), 0);
    const sumS = state.disciplines.reduce((acc, d) => acc + (Number(d.self_study) || 0), 0);
    const sumTotal = sumL + sumP + sumS;

    container.innerHTML = `
      <div class="master-detail-grid">
        <!-- ЛІВА ПАНЕЛЬ (35%): Форма створення/редагування дисципліни -->
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-book"></i> ${sel.id ? 'Редагування дисципліни' : 'Нова дисципліна НП'}</h3>
            ${sel.id ? `<button type="button" class="btn btn-default btn-sm" id="btn-m4-new-disc">+ Нова</button>` : ''}
          </div>
          <div class="box-body">
            <form id="m4-disc-form" style="display:grid; gap:8px;">
              <div style="display:flex; gap:8px;">
                <div style="width:90px;"><label>Код</label><input id="d-code" class="form-control" style="width:100%;" required value="${escapeHtml(sel.code)}" placeholder="ОК-04" /></div>
                <div style="flex:1;"><label>Назва дисципліни *</label><input id="d-name" class="form-control" style="width:100%;" required value="${escapeHtml(sel.name)}" /></div>
              </div>
              <div><label>Закріплена кафедра ДТЕУ</label><input id="d-dept" class="form-control" style="width:100%;" value="${escapeHtml(sel.department)}" /></div>
              <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px;">
                <div><label>ЄКТС</label><input id="d-ects" type="number" min="1" max="15" class="form-control" style="width:100%;" value="${sel.credits_ects}" /></div>
                <div><label>Лек.</label><input id="d-lec" type="number" min="0" class="form-control" style="width:100%;" value="${sel.lectures}" /></div>
                <div><label>Практ.</label><input id="d-prac" type="number" min="0" class="form-control" style="width:100%;" value="${sel.practicals}" /></div>
                <div><label>СРС</label><input id="d-self" type="number" min="0" class="form-control" style="width:100%;" value="${sel.self_study}" /></div>
              </div>
              <div><label>Форма контролю</label><input id="d-ctrl" class="form-control" style="width:100%;" value="${escapeHtml(sel.control_form || 'Тестування НМТ')}" /></div>
              <div style="display:flex; gap:8px;">
                <div style="flex:1;"><label>ID курсу Moodle</label><input id="d-mid" class="form-control" style="width:100%;" value="${escapeHtml(sel.moodle_course_id || '')}" /></div>
                <div style="flex:2;"><label>URL курсу СДО</label><input id="d-murl" class="form-control" style="width:100%;" value="${escapeHtml(sel.moodle_url || '')}" /></div>
              </div>
              <label style="display:flex; align-items:center; gap:8px; cursor:pointer; margin:4px 0;">
                <input type="checkbox" id="d-mand" ${sel.is_mandatory ? 'checked' : ''} />
                <span>Обов’язкова дисципліна (3 базові)</span>
              </label>
              <button type="submit" class="btn btn-success btn-sm" style="width:100%;">
                <i class="fa-solid fa-floppy-disk"></i> Зберегти дисципліну
              </button>
            </form>
          </div>
        </div>

        <!-- ПРАВА ПАНЕЛЬ (65%): Таблиця освітніх компонентів -->
        <div class="box box-success">
          <div class="box-header">
            <h3 class="box-title">Освітні компоненти НП 0 курсу (${state.disciplines.length})</h3>
            <span style="font-size:11px;color:#666;">Норма: 1 кредит ЄКТС = 30 год.</span>
          </div>
          <div class="box-body" style="padding:8px;">
            <div class="table-responsive">
              <table class="table table-bordered" style="font-size:12px;">
                <thead>
                  <tr>
                    <th>Код</th>
                    <th>Дисципліна / Кафедра</th>
                    <th>Тип</th>
                    <th style="text-align:center;">ЄКТС</th>
                    <th style="text-align:center;">Л/П/СРС</th>
                    <th style="text-align:center;">Всього</th>
                    <th>СДО</th>
                    <th>Дії</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.disciplines.map((d) => {
                    const rowSum = (Number(d.lectures) || 0) + (Number(d.practicals) || 0) + (Number(d.self_study) || 0);
                    const expected = (Number(d.credits_ects) || 0) * 30;
                    const mismatch = rowSum !== expected;
                    return `
                      <tr class="${mismatch ? 'cell-deadline' : ''}">
                        <td><strong>${escapeHtml(d.code)}</strong></td>
                        <td>
                          <div style="font-weight:600;">${escapeHtml(d.name)}</div>
                          <div style="font-size:10.5px;color:#666;">${escapeHtml(d.department || '—')}</div>
                        </td>
                        <td>${d.is_mandatory ? '<span class="badge badge-primary">Обов’язк.</span>' : '<span class="badge badge-warning">4-й предм.</span>'}</td>
                        <td style="text-align:center;"><strong>${d.credits_ects}</strong></td>
                        <td style="text-align:center;">${d.lectures} / ${d.practicals} / ${d.self_study}</td>
                        <td style="text-align:center;font-weight:700;${mismatch ? 'color:#C87F0A;' : 'color:#00A65A;'}">
                          ${rowSum} ${mismatch ? `<div style="font-size:9.5px;">(треба ${expected})</div>` : '✓'}
                        </td>
                        <td>${d.moodle_url ? `<a href="${escapeHtml(d.moodle_url)}" target="_blank" rel="noopener">${escapeHtml(d.moodle_course_id || 'Курс')}</a>` : '—'}</td>
                        <td>
                          <div class="action-triggers">
                            <button type="button" class="btn-flag btn-m4-edit" data-id="${escapeHtml(d.id)}"><i class="fa-solid fa-pen"></i></button>
                            <button type="button" class="btn-flag btn-flag-danger btn-m4-del" data-id="${escapeHtml(d.id)}"><i class="fa-solid fa-trash"></i></button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
                <tfoot>
                  <tr style="background:#F4F6F9;font-weight:700;">
                    <td colspan="3" style="text-align:right;">Підсумок за планом:</td>
                    <td style="text-align:center;">${sumCredits}</td>
                    <td style="text-align:center;">${sumL} / ${sumP} / ${sumS}</td>
                    <td style="text-align:center;">${sumTotal}</td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-m4-new-disc')?.addEventListener('click', () => {
      state.selectedDisciplineId = null;
      renderPlans(container);
    });

    document.getElementById('m4-disc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const obj = {
        id: sel.id || 'd-' + Date.now(),
        code: document.getElementById('d-code').value.trim(),
        name: document.getElementById('d-name').value.trim(),
        department: document.getElementById('d-dept').value.trim(),
        credits_ects: Number(document.getElementById('d-ects').value) || 0,
        lectures: Number(document.getElementById('d-lec').value) || 0,
        practicals: Number(document.getElementById('d-prac').value) || 0,
        self_study: Number(document.getElementById('d-self').value) || 0,
        control_form: document.getElementById('d-ctrl').value.trim() || 'Тестування НМТ',
        moodle_course_id: document.getElementById('d-mid').value.trim(),
        moodle_url: document.getElementById('d-murl').value.trim(),
        is_mandatory: document.getElementById('d-mand').checked
      };

      const totalH = obj.lectures + obj.practicals + obj.self_study;
      if (totalH !== obj.credits_ects * 30) {
        window.UXCore.showToast('warning', 'Порушено баланс годин', `Сума (${totalH}) не дорівнює ${obj.credits_ects * 30} год. (${obj.credits_ects} × 30).`);
      }

      if (sel.id) {
        const idx = state.disciplines.findIndex((x) => x.id === sel.id);
        if (idx >= 0) state.disciplines[idx] = obj;
      } else {
        state.disciplines.push(obj);
      }

      if (window.db) {
        try {
          await window.db.from('disciplines').upsert(obj);
        } catch (err) {
          console.warn('[M4] disciplines upsert:', err);
        }
      }

      state.selectedDisciplineId = null;
      window.UXCore.showToast('success', 'Збережено', `Дисципліну «${obj.name}» оновлено.`);
      renderPlans(container);
    });

    container.querySelectorAll('.btn-m4-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDisciplineId = btn.getAttribute('data-id');
        renderPlans(container);
      });
    });

    container.querySelectorAll('.btn-m4-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const ok = await window.UXCore.confirmAction('Видалити цю дисципліну з навчального плану?', 'Видалення');
        if (!ok) return;
        state.disciplines = state.disciplines.filter((x) => x.id !== id);
        if (window.db) {
          await window.db.from('disciplines').delete().eq('id', id);
        }
        window.UXCore.showToast('warning', 'Видалено', 'Дисципліну вилучено з НП.');
        renderPlans(container);
      });
    });
  }

  /* ========================================================================
   * МОДУЛЬ 4.2: ІНДИВІДУАЛЬНІ НАВЧАЛЬНІ ПЛАНИ (ІНП) ТА СДО MOODLE
   * ======================================================================== */
  async function renderLms(container) {
    if (!container) return;
    await ensureLoaded();

    const filtered = state.plans.filter((p) => state.selectedGroupCode === 'all' || p.group_code === state.selectedGroupCode);

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <label>Група 0 курсу</label>
          <select id="m4-inp-group" class="form-control">
            <option value="all">Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-m4-resync-inp">
          <i class="fa-solid fa-arrows-rotate"></i> Масова ресинхронізація ІНП та СДО
        </button>
      </div>

      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-laptop-code"></i> Індивідуальні навчальні плани та акаунти СДО Moodle (${filtered.length})</h3>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead>
              <tr>
                <th>№</th>
                <th>Слухач</th>
                <th>Група</th>
                <th>Індивідуальний план (3 обов’язк. + 4-й предм.)</th>
                <th>Логін СДО Moodle</th>
                <th>Тимчас. пароль</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? '<tr><td colspan="6" style="text-align:center;color:#888;">ІНП ще не згенеровано.</td></tr>' :
                filtered.map((p, i) => {
                  const st = state.students.find((s) => s.id === p.student_id);
                  return `
                    <tr>
                      <td>${i + 1}</td>
                      <td><strong>${escapeHtml(st ? st.full_name : p.student_id)}</strong></td>
                      <td><span class="badge badge-primary">${escapeHtml(p.group_code || '—')}</span></td>
                      <td>${escapeHtml((p.subjects || []).join(', '))}</td>
                      <td style="font-family:monospace;">${escapeHtml(p.moodle_login || '—')}</td>
                      <td style="font-family:monospace;">${escapeHtml(p.moodle_pass || '********')}</td>
                    </tr>`;
                }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('m4-inp-group').addEventListener('change', (e) => {
      state.selectedGroupCode = e.target.value;
      renderLms(container);
    });

    document.getElementById('btn-m4-resync-inp').addEventListener('click', () => {
      let created = 0;
      state.students.forEach((s) => {
        if (!state.plans.some((p) => p.student_id === s.id)) {
          created++;
          state.plans.push({
            id: 'ip-' + Date.now() + created,
            student_id: s.id,
            group_code: s.group_code || 'ПВ-01-Д',
            subjects: ['Українська мова', 'Математика', 'Історія України', s.fourth_subject || 'Іноземна мова'],
            moodle_login: `st${created}@pv.dteu.edu.ua`,
            moodle_pass: 'Pv#2027' + Math.floor(10 + Math.random() * 89)
          });
        }
      });
      window.UXCore.showToast('success', 'Синхронізацію завершено', created > 0 ? `Згенеровано ${created} нових ІНП та облікових записів СДО.` : 'Усі слухачі вже мають актуальні ІНП.');
      renderLms(container);
    });
  }

  /* ========================================================================
   * МОДУЛЬ 4.3: ДИСПЕТЧЕР РОЗКЛАДУ ЗАНЯТЬ ТА КУРАТОРСЬКИХ ГОДИН
   * ======================================================================== */
  async function renderTimetable(container) {
    if (!container) return;
    await ensureLoaded();

    const list = state.schedule
      .filter((r) => state.selectedGroupCode === 'all' || r.group_code === state.selectedGroupCode)
      .sort((a, b) => `${a.lesson_date}-${a.pair_no}`.localeCompare(`${b.lesson_date}-${b.pair_no}`));

    container.innerHTML = `
      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-calendar-plus"></i> Додати заняття / кураторську годину</h3>
        </div>
        <div class="box-body">
          <form id="m4-sch-form" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:8px; align-items:end;">
            <div>
              <label>Група</label>
              <select id="sc-grp" class="form-control" style="width:100%;">
                ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
              </select>
            </div>
            <div><label>Дата</label><input id="sc-date" type="date" class="form-control" style="width:100%;" value="${new Date().toISOString().slice(0, 10)}" /></div>
            <div><label>Пара (1–8)</label><input id="sc-pair" type="number" min="1" max="8" value="1" class="form-control" style="width:100%;" /></div>
            <div>
              <label>Дисципліна</label>
              <select id="sc-disc" class="form-control" style="width:100%;">
                ${state.disciplines.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')}
                <option value="Обов’язкова кураторська година">Обов’язкова кураторська година</option>
              </select>
            </div>
            <div><label>Ауд. / Посилання Zoom</label><input id="sc-room" class="form-control" style="width:100%;" placeholder="Б-204 / https://..." /></div>
            <div><label>Викладач / Куратор</label><input id="sc-teacher" class="form-control" style="width:100%;" placeholder="Петренко М. І." /></div>
            <label style="display:flex;align-items:center;gap:6px;height:33px;margin:0;cursor:pointer;">
              <input type="checkbox" id="sc-cur-hr" /> <span>Кур. година</span>
            </label>
            <button type="submit" class="btn btn-success btn-sm"><i class="fa-solid fa-plus"></i> Додати</button>
          </form>
        </div>
      </div>

      <div class="box box-success">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-calendar-days"></i> Розклад занять (${list.length})</h3>
          <select id="m4-sch-filter" class="form-control" style="height:28px;">
            <option value="all">Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>
        <div class="box-body" style="padding:8px;">
          <table class="table table-bordered" style="font-size:12px;">
            <thead><tr><th>Дата</th><th>Пара</th><th>Група</th><th>Дисципліна</th><th>Ауд. / Відеоконференція</th><th>Викладач / Куратор</th><th>Дії</th></tr></thead>
            <tbody>
              ${list.map((r) => `
                <tr style="${r.is_curator_hour ? 'background:#FFFDF0;' : ''}">
                  <td>${escapeHtml(r.lesson_date)}</td>
                  <td style="text-align:center;"><strong>${r.pair_no}</strong></td>
                  <td><span class="badge badge-primary">${escapeHtml(r.group_code)}</span></td>
                  <td><strong>${escapeHtml(r.discipline_name)}</strong> ${r.is_curator_hour ? '<span class="badge badge-warning">Кур. година</span>' : ''}</td>
                  <td>${r.room_or_link && r.room_or_link.startsWith('http') ? `<a href="${escapeHtml(r.room_or_link)}" target="_blank" rel="noopener">Відеоконференція</a>` : escapeHtml(r.room_or_link || '—')}</td>
                  <td>${escapeHtml(r.teacher_name || '—')}</td>
                  <td><button type="button" class="btn-flag btn-flag-danger btn-sc-del" data-id="${escapeHtml(r.id)}"><i class="fa-solid fa-trash"></i></button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('m4-sch-filter').addEventListener('change', (e) => {
      state.selectedGroupCode = e.target.value;
      renderTimetable(container);
    });

    document.getElementById('m4-sch-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const isCur = document.getElementById('sc-cur-hr').checked;
      const item = {
        id: 'sc-' + Date.now(),
        group_code: document.getElementById('sc-grp').value,
        lesson_date: document.getElementById('sc-date').value,
        pair_no: Number(document.getElementById('sc-pair').value) || 1,
        discipline_name: isCur ? 'Обов’язкова кураторська година' : document.getElementById('sc-disc').value,
        is_curator_hour: isCur,
        room_or_link: document.getElementById('sc-room').value.trim(),
        teacher_name: document.getElementById('sc-teacher').value.trim()
      };
      state.schedule.push(item);
      if (window.db) {
        await window.db.from('schedule').insert(item);
      }
      window.UXCore.showToast('success', 'Додано в розклад', `${item.lesson_date}, пара ${item.pair_no} (${item.group_code}).`);
      renderTimetable(container);
    });

    container.querySelectorAll('.btn-sc-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const ok = await window.UXCore.confirmAction('Видалити заняття з розкладу?', 'Видалення слота');
        if (!ok) return;
        state.schedule = state.schedule.filter((r) => r.id !== id);
        if (window.db) await window.db.from('schedule').delete().eq('id', id);
        renderTimetable(container);
      });
    });
  }

  return {
    renderPlans,
    renderLms,
    renderTimetable
  };
})();
