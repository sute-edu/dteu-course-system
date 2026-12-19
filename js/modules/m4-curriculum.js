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
   * РОЗКЛАД ЗАНЯТЬ (СТИЛЬ 1С + ПЕРЕМИКАЧ «ТАБЛИЦЯ / КАЛЕНДАР»)
   * ======================================================================== */
  async function renderTimetable(container) {
    if (!container) return;
    await ensureLoaded();

    const viewMode = state.timetableView || 'table'; // 'table' | 'calendar'
    const calMonth = state.calendarMonth || new Date().toISOString().slice(0, 7);

    const list = state.schedule
      .filter((r) => state.selectedGroupCode === 'all' || r.group_code === state.selectedGroupCode)
      .sort((a, b) => `${a.lesson_date}-${a.pair_no}`.localeCompare(`${b.lesson_date}-${b.pair_no}`));

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-group">
          <label>Група</label>
          <select id="m4-sch-filter" class="form-control">
            <option value="all" ${state.selectedGroupCode === 'all' ? 'selected' : ''}>Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>

        <button type="button" class="btn btn-success btn-sm" id="btn-m4-open-add-lesson">
          <i class="fa-solid fa-plus"></i> Призначити заняття
        </button>

        <div style="margin-left:auto;display:flex;gap:4px;">
          <button type="button" class="btn btn-sm ${viewMode === 'table' ? 'btn-primary' : 'btn-default'}" id="btn-view-table">
            <i class="fa-solid fa-table"></i> Табличний вигляд
          </button>
          <button type="button" class="btn btn-sm ${viewMode === 'calendar' ? 'btn-primary' : 'btn-default'}" id="btn-view-calendar">
            <i class="fa-solid fa-calendar-days"></i> Календарний вигляд
          </button>
        </div>
      </div>

      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-calendar-days"></i> Розклад занять (${list.length})</h3>
          ${viewMode === 'calendar' ? `<input type="month" id="m4-cal-month" class="form-control" style="height:28px;" value="${escapeHtml(calMonth)}" />` : ''}
        </div>
        <div class="box-body" style="padding:8px;" id="m4-timetable-body"></div>
      </div>
    `;

    const body = document.getElementById('m4-timetable-body');
    if (viewMode === 'table') {
      body.innerHTML = `
        <table class="table table-bordered" style="font-size:12px;">
          <thead>
            <tr>
              <th>Дата</th>
              <th style="width:60px;text-align:center;">Пара</th>
              <th>Група</th>
              <th>Дисципліна</th>
              <th>Аудиторія / Посилання</th>
              <th>Викладач / Куратор</th>
              <th style="width:60px;text-align:center;">Дії</th>
            </tr>
          </thead>
          <tbody>
            ${list.length === 0
              ? '<tr><td colspan="7" style="text-align:center;color:#777;padding:16px;">Розклад порожній. Натисніть «+ Призначити заняття».</td></tr>'
              : list.map((r) => `
                <tr style="${r.is_curator_hour ? 'background:#FFFDF0;' : ''}">
                  <td>${escapeHtml(r.lesson_date)}</td>
                  <td style="text-align:center;"><strong>${r.pair_no}</strong></td>
                  <td><span class="badge badge-primary">${escapeHtml(r.group_code)}</span></td>
                  <td><strong>${escapeHtml(r.discipline_name)}</strong> ${r.is_curator_hour ? '<span class="badge badge-warning">Кураторська година</span>' : ''}</td>
                  <td>${r.room_or_link && r.room_or_link.startsWith('http') ? `<a href="${escapeHtml(r.room_or_link)}" target="_blank" rel="noopener">Відеоконференція</a>` : escapeHtml(r.room_or_link || '—')}</td>
                  <td>${escapeHtml(r.teacher_name || '—')}</td>
                  <td style="text-align:center;">
                    <button type="button" class="btn-flag btn-flag-danger btn-sc-del" data-id="${escapeHtml(r.id)}"><i class="fa-solid fa-trash"></i></button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      `;
    } else {
      const [y, m] = calMonth.split('-').map(Number);
      const firstDay = new Date(y, m - 1, 1);
      const daysInMonth = new Date(y, m, 0).getDate();
      const startOffset = (firstDay.getDay() + 6) % 7; // Пн = 0
      const cells = [];
      for (let i = 0; i < startOffset; i++) cells.push('<div style="background:#F8FAFC;border:1px solid #E5E7EB;min-height:92px;"></div>');
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayLessons = list.filter((r) => r.lesson_date === iso);
        cells.push(`
          <div class="cal-day-cell" data-date="${iso}" style="border:1px solid #E5E7EB;min-height:92px;padding:4px;cursor:pointer;background:#FFFFFF;">
            <div style="font-size:11px;font-weight:700;color:#555;margin-bottom:4px;">${d}</div>
            ${dayLessons.map((l) => `
              <div style="font-size:10px;padding:2px 4px;margin-bottom:3px;border-radius:2px;color:#fff;background:${l.is_curator_hour ? '#F39C12' : '#4E73DF'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(l.discipline_name)}">
                ${l.pair_no} п. ${escapeHtml(l.discipline_name)}
              </div>
            `).join('')}
          </div>
        `);
      }
      body.innerHTML = `
        <div style="display:grid;grid-template-columns:repeat(7,1fr);font-size:11px;font-weight:700;text-align:center;margin-bottom:4px;color:#555;">
          <div>Пн</div><div>Вт</div><div>Ср</div><div>Чт</div><div>Пт</div><div>Сб</div><div>Нд</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;">
          ${cells.join('')}
        </div>
      `;
      body.querySelectorAll('.cal-day-cell').forEach((cell) => {
        cell.addEventListener('click', () => openAddLessonModal(cell.getAttribute('data-date'), () => renderTimetable(container)));
      });
    }

    document.getElementById('m4-sch-filter').addEventListener('change', (e) => {
      state.selectedGroupCode = e.target.value;
      renderTimetable(container);
    });
    document.getElementById('btn-view-table').addEventListener('click', () => {
      state.timetableView = 'table';
      renderTimetable(container);
    });
    document.getElementById('btn-view-calendar').addEventListener('click', () => {
      state.timetableView = 'calendar';
      renderTimetable(container);
    });
    document.getElementById('m4-cal-month')?.addEventListener('change', (e) => {
      state.calendarMonth = e.target.value;
      renderTimetable(container);
    });
    document.getElementById('btn-m4-open-add-lesson').addEventListener('click', () => {
      openAddLessonModal(new Date().toISOString().slice(0, 10), () => renderTimetable(container));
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

  function openAddLessonModal(defaultDate, onSaved) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog" style="max-width:560px;">
        <div class="modal-header">
          <h4 class="modal-title"><i class="fa-solid fa-calendar-plus"></i> Призначити заняття</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <form id="m4-modal-sch-form">
          <div class="modal-body" style="display:grid;gap:10px;">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
              <div><label>Група</label><select id="ms-grp" class="form-control" style="width:100%;">${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}</select></div>
              <div><label>Дата</label><input id="ms-date" type="date" class="form-control" style="width:100%;" value="${escapeHtml(defaultDate)}" required /></div>
              <div><label>Пара (1–8)</label><input id="ms-pair" type="number" min="1" max="8" value="1" class="form-control" style="width:100%;" /></div>
            </div>
            <div>
              <label>Дисципліна</label>
              <select id="ms-disc" class="form-control" style="width:100%;">
                ${state.disciplines.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`).join('')}
                <option value="Обов’язкова кураторська година">Обов’язкова кураторська година</option>
              </select>
            </div>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input type="checkbox" id="ms-cur-hr" /> <span>Кураторська година</span>
            </label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div><label>Аудиторія / посилання</label><input id="ms-room" class="form-control" style="width:100%;" placeholder="Б-204 / https://..." /></div>
              <div><label>Викладач / Куратор</label><input id="ms-teacher" class="form-control" style="width:100%;" placeholder="ПІБ" /></div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
            <button type="submit" class="btn btn-success btn-sm">Зберегти в розклад</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#m4-modal-sch-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const isCur = backdrop.querySelector('#ms-cur-hr').checked;
      const item = {
        id: 'sc-' + Date.now(),
        group_code: backdrop.querySelector('#ms-grp').value,
        lesson_date: backdrop.querySelector('#ms-date').value,
        pair_no: Number(backdrop.querySelector('#ms-pair').value) || 1,
        discipline_name: isCur ? 'Обов’язкова кураторська година' : backdrop.querySelector('#ms-disc').value,
        is_curator_hour: isCur,
        room_or_link: backdrop.querySelector('#ms-room').value.trim(),
        teacher_name: backdrop.querySelector('#ms-teacher').value.trim()
      };
      state.schedule.push(item);
      if (window.db) await window.db.from('schedule').insert(item);
      window.UXCore.showToast('success', 'Заняття призначено', `${item.lesson_date}, пара ${item.pair_no} (${item.group_code}).`);
      close();
      if (typeof onSaved === 'function') onSaved();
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
