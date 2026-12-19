/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 4: Навчальні плани, СДО та Розклад
 * Робота виключно з реальними таблицями Supabase (без демо-даних)
 * ============================================================================
 */

window.M4Curriculum = (function () {
  'use strict';

  const state = {
    disciplines: [],
    groups: [],
    students: [],
    plans: [],
    schedule: [],
    selectedDisciplineId: null,
    selectedGroupCode: 'all',
    timetableView: 'table', // 'table' | 'calendar'
    calendarMonth: new Date().toISOString().slice(0, 7)
  };

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  async function ensureLoaded() {
    if (!window.db) {
      state.disciplines = [];
      state.groups = [];
      state.students = [];
      state.plans = [];
      state.schedule = [];
      return;
    }
    try {
      const [dRes, gRes, sRes, ipRes, scRes] = await Promise.all([
        window.db.from('disciplines').select('*').order('code', { ascending: true }),
        window.db.from('groups').select('id, code, study_form'),
        window.db.from('students').select('id, full_name, group_code, fourth_subject'),
        window.db.from('individual_plans').select('*'),
        window.db.from('schedule').select('*').order('lesson_date', { ascending: true })
      ]);
      state.disciplines = Array.isArray(dRes.data) ? dRes.data : [];
      state.groups = Array.isArray(gRes.data) ? gRes.data : [];
      state.students = Array.isArray(sRes.data) ? sRes.data : [];
      state.plans = Array.isArray(ipRes.data) ? ipRes.data : [];
      state.schedule = Array.isArray(scRes.data) ? scRes.data : [];
    } catch (err) {
      console.warn('[M4] Supabase load warning:', err);
    }
  }

  /* ========================================================================
   * ДИСЦИПЛІНИ ТА НАВЧАЛЬНІ ПЛАНИ (Master-Detail)
   * ======================================================================== */
  async function renderPlans(container) {
    if (!container) return;
    await ensureLoaded();

    const editDisc = state.selectedDisciplineId
      ? state.disciplines.find((d) => d.id === state.selectedDisciplineId) || null
      : null;

    const totalCredits = state.disciplines.reduce((sum, d) => sum + (Number(d.credits_ects) || 0), 0);
    const totalLectures = state.disciplines.reduce((sum, d) => sum + (Number(d.lectures) || 0), 0);
    const totalPracticals = state.disciplines.reduce((sum, d) => sum + (Number(d.practicals) || 0), 0);
    const totalSelf = state.disciplines.reduce((sum, d) => sum + (Number(d.self_study) || 0), 0);
    const totalHours = totalLectures + totalPracticals + totalSelf;

    container.innerHTML = `
      <div class="master-detail-grid">
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-book"></i> ${editDisc ? 'Редагування дисципліни' : 'Нова дисципліна'}</h3>
            ${editDisc ? '<button type="button" class="btn btn-default btn-sm" id="btn-m4-reset-disc">Скасувати</button>' : ''}
          </div>
          <div class="box-body">
            <form id="m4-disc-form" style="display:grid;gap:9px;">
              <div style="display:grid;grid-template-columns:1fr 2fr;gap:8px;">
                <div><label>Код *</label><input id="d-code" class="form-control" style="width:100%;" required value="${escapeHtml(editDisc?.code || '')}" placeholder="ОК-01" /></div>
                <div><label>Кредити ЄКТС *</label><input id="d-credits" type="number" step="0.5" min="0.5" max="30" class="form-control" style="width:100%;" required value="${escapeHtml(editDisc?.credits_ects ?? 4)}" /></div>
              </div>
              <div><label>Назва дисципліни *</label><input id="d-name" class="form-control" style="width:100%;" required value="${escapeHtml(editDisc?.name || '')}" /></div>
              <div><label>Кафедра ДТЕУ</label><input id="d-dept" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.department || '')}" /></div>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
                <div><label>Лекції (год.)</label><input id="d-lec" type="number" min="0" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.lectures ?? 30)}" /></div>
                <div><label>Практ. (год.)</label><input id="d-prac" type="number" min="0" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.practicals ?? 40)}" /></div>
                <div><label>СРС (год.)</label><input id="d-self" type="number" min="0" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.self_study ?? 50)}" /></div>
              </div>
              <div id="d-balance-hint" style="font-size:11.5px;color:#858796;"></div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <div><label>Форма контролю</label><input id="d-ctrl" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.control_form || 'Тестування НМТ')}" /></div>
                <div><label>ID курсу СДО</label><input id="d-moodle-id" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.moodle_course_id || '')}" /></div>
              </div>
              <div><label>URL курсу в СДО Moodle</label><input id="d-moodle-url" class="form-control" style="width:100%;" value="${escapeHtml(editDisc?.moodle_url || '')}" placeholder="https://moodle.dteu.edu.ua/..." /></div>
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="checkbox" id="d-mandatory" ${editDisc ? (editDisc.is_mandatory ? 'checked' : '') : 'checked'} />
                <span>Обов’язкова дисципліна</span>
              </label>
              <button type="submit" class="btn btn-success btn-sm" style="width:100%;">
                <i class="fa-solid fa-floppy-disk"></i> ${editDisc ? 'Оновити дисципліну' : 'Додати в навчальний план'}
              </button>
            </form>
          </div>
        </div>

        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-list"></i> Реєстр освітніх компонентів (${state.disciplines.length})</h3>
          </div>
          <div class="box-body" style="padding:0;">
            <div class="table-responsive">
              <table class="table table-bordered" style="font-size:12px;">
                <thead>
                  <tr>
                    <th>Код</th>
                    <th>Назва дисципліни</th>
                    <th style="text-align:center;">ЄКТС</th>
                    <th style="text-align:center;">Лекц.</th>
                    <th style="text-align:center;">Практ.</th>
                    <th style="text-align:center;">СРС</th>
                    <th style="text-align:center;">Разом год.</th>
                    <th style="text-align:center;">Тип</th>
                    <th style="width:84px;text-align:center;">Дії</th>
                  </tr>
                </thead>
                <tbody>
                  ${state.disciplines.length === 0
                    ? '<tr><td colspan="9" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                    : state.disciplines.map((d) => {
                      const sumH = (Number(d.lectures) || 0) + (Number(d.practicals) || 0) + (Number(d.self_study) || 0);
                      const expectedH = (Number(d.credits_ects) || 0) * 30;
                      const mismatch = Math.abs(sumH - expectedH) > 0.01;
                      return `
                        <tr style="${mismatch ? 'background:#FFFDF0;' : ''}">
                          <td><strong>${escapeHtml(d.code)}</strong></td>
                          <td>
                            <strong>${escapeHtml(d.name)}</strong>
                            ${d.department ? `<div style="font-size:10.5px;color:#858796;">${escapeHtml(d.department)}</div>` : ''}
                          </td>
                          <td style="text-align:center;">${d.credits_ects || 0}</td>
                          <td style="text-align:center;">${d.lectures || 0}</td>
                          <td style="text-align:center;">${d.practicals || 0}</td>
                          <td style="text-align:center;">${d.self_study || 0}</td>
                          <td style="text-align:center;font-weight:700;color:${mismatch ? '#C87F0A' : '#3A3B45'};" title="Очікувано: ${expectedH} год.">
                            ${sumH}${mismatch ? ' !' : ''}
                          </td>
                          <td style="text-align:center;">
                            ${d.is_mandatory ? '<span class="badge badge-primary">Обов’язк.</span>' : '<span class="badge badge-warning">4-й предм.</span>'}
                          </td>
                          <td style="text-align:center;">
                            <div class="action-triggers">
                              <button type="button" class="btn-flag btn-d-edit" data-id="${escapeHtml(d.id)}" title="Редагувати"><i class="fa-solid fa-pen"></i></button>
                              <button type="button" class="btn-flag btn-flag-danger btn-d-del" data-id="${escapeHtml(d.id)}" title="Видалити"><i class="fa-solid fa-trash"></i></button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                </tbody>
                <tfoot>
                  <tr style="background:#F8F9FC;font-weight:700;">
                    <td colspan="2" style="text-align:right;">Підсумок навчального плану:</td>
                    <td style="text-align:center;">${totalCredits}</td>
                    <td style="text-align:center;">${totalLectures}</td>
                    <td style="text-align:center;">${totalPracticals}</td>
                    <td style="text-align:center;">${totalSelf}</td>
                    <td style="text-align:center;">${totalHours}</td>
                    <td colspan="2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    const updateBalanceHint = () => {
      const credits = Number(document.getElementById('d-credits').value) || 0;
      const lec = Number(document.getElementById('d-lec').value) || 0;
      const prac = Number(document.getElementById('d-prac').value) || 0;
      const self = Number(document.getElementById('d-self').value) || 0;
      const sum = lec + prac + self;
      const expected = credits * 30;
      const hint = document.getElementById('d-balance-hint');
      if (!hint) return;
      if (Math.abs(sum - expected) <= 0.01) {
        hint.innerHTML = `<span style="color:#1CC88A;font-weight:600;">✓ Баланс годин збігається: ${sum} / ${expected} год.</span>`;
      } else {
        hint.innerHTML = `<span style="color:#C87F0A;font-weight:600;">⚠ Увага: сума ${sum} год. ≠ ${expected} год. (${credits} × 30)</span>`;
      }
    };
    ['d-credits', 'd-lec', 'd-prac', 'd-self'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateBalanceHint);
    });
    updateBalanceHint();

    document.getElementById('btn-m4-reset-disc')?.addEventListener('click', () => {
      state.selectedDisciplineId = null;
      renderPlans(container);
    });

    document.getElementById('m4-disc-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const payload = {
        code: document.getElementById('d-code').value.trim(),
        name: document.getElementById('d-name').value.trim(),
        department: document.getElementById('d-dept').value.trim(),
        credits_ects: Number(document.getElementById('d-credits').value) || 0,
        lectures: Number(document.getElementById('d-lec').value) || 0,
        practicals: Number(document.getElementById('d-prac').value) || 0,
        self_study: Number(document.getElementById('d-self').value) || 0,
        control_form: document.getElementById('d-ctrl').value.trim(),
        is_mandatory: document.getElementById('d-mandatory').checked,
        moodle_course_id: document.getElementById('d-moodle-id').value.trim(),
        moodle_url: document.getElementById('d-moodle-url').value.trim()
      };
      try {
        if (editDisc) {
          const { error } = await window.db.from('disciplines').update(payload).eq('id', editDisc.id);
          if (error) throw error;
          window.UXCore.showToast('success', 'Оновлено', `Дисципліну ${payload.code} оновлено в Supabase.`);
        } else {
          const { error } = await window.db.from('disciplines').insert(payload);
          if (error) throw error;
          window.UXCore.showToast('success', 'Додано', `Дисципліну ${payload.code} збережено в Supabase.`);
        }
        state.selectedDisciplineId = null;
        renderPlans(container);
      } catch (err) {
        window.UXCore.showToast('error', 'Помилка збереження', err.message || 'Не вдалося зберегти дисципліну.');
      }
    });

    container.querySelectorAll('.btn-d-edit').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.selectedDisciplineId = btn.getAttribute('data-id');
        renderPlans(container);
      });
    });

    container.querySelectorAll('.btn-d-del').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const ok = await window.UXCore.confirmAction('Видалити дисципліну з навчального плану?', 'Видалення дисципліни');
        if (!ok || !window.db) return;
        const { error } = await window.db.from('disciplines').delete().eq('id', id);
        if (error) {
          window.UXCore.showToast('error', 'Помилка видалення', error.message);
          return;
        }
        if (state.selectedDisciplineId === id) state.selectedDisciplineId = null;
        window.UXCore.showToast('success', 'Видалено', 'Дисципліну вилучено з бази даних.');
        renderPlans(container);
      });
    });
  }

  /* ========================================================================
   * ІНДИВІДУАЛЬНІ НАВЧАЛЬНІ ПЛАНИ (ІНП) ТА СДО MOODLE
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
            <option value="all" ${state.selectedGroupCode === 'all' ? 'selected' : ''}>Усі групи</option>
            ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
          </select>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-m4-resync-inp">
          <i class="fa-solid fa-arrows-rotate"></i> Масова ресинхронізація ІНП та СДО
        </button>
      </div>

      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-laptop-code"></i> Індивідуальні навчальні плани та акаунти СДО (${filtered.length})</h3>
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
              ${filtered.length === 0
                ? '<tr><td colspan="6" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
                : filtered.map((p, i) => {
                  const st = state.students.find((s) => s.id === p.student_id);
                  return `
                    <tr>
                      <td>${i + 1}</td>
                      <td><strong>${escapeHtml(st ? st.full_name : p.student_id)}</strong></td>
                      <td><span class="badge badge-primary">${escapeHtml(p.group_code || '—')}</span></td>
                      <td>${escapeHtml(Array.isArray(p.subjects) ? p.subjects.join(', ') : (p.subjects || '—'))}</td>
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

    document.getElementById('btn-m4-resync-inp').addEventListener('click', async () => {
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const missing = state.students.filter((s) => !state.plans.some((p) => p.student_id === s.id));
      if (missing.length === 0) {
        window.UXCore.showToast('info', 'Актуально', 'Усі слухачі вже мають сформовані ІНП.');
        return;
      }
      const payload = missing.map((s, idx) => ({
        student_id: s.id,
        group_code: s.group_code || '',
        subjects: ['Українська мова', 'Математика', 'Історія України', s.fourth_subject || 'Іноземна мова'],
        moodle_login: `st${idx + 1}_${String(s.id).slice(0, 6)}@pv.dteu.edu.ua`,
        moodle_pass: 'Pv#2027' + Math.floor(10 + Math.random() * 89)
      }));
      const { error } = await window.db.from('individual_plans').insert(payload);
      if (error) {
        window.UXCore.showToast('error', 'Помилка синхронізації', error.message);
        return;
      }
      window.UXCore.showToast('success', 'Синхронізацію завершено', `Згенеровано ${payload.length} нових ІНП у Supabase.`);
      renderLms(container);
    });
  }

  /* ========================================================================
   * РОЗКЛАД ЗАНЯТЬ (СТИЛЬ 1С + ПЕРЕМИКАЧ «ТАБЛИЧНИЙ / КАЛЕНДАРНИЙ ВИГЛЯД»)
   * ======================================================================== */
  async function renderTimetable(container) {
    if (!container) return;
    await ensureLoaded();

    const viewMode = state.timetableView || 'table';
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
              ? '<tr><td colspan="7" style="text-align:center;color:#858796;padding:24px;">Записів у базі даних ще немає.</td></tr>'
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
      const startOffset = (firstDay.getDay() + 6) % 7;
      const cells = [];
      for (let i = 0; i < startOffset; i++) {
        cells.push('<div style="background:#F8F9FC;border:1px solid #E3E6F0;min-height:92px;"></div>');
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const dayLessons = list.filter((r) => r.lesson_date === iso);
        cells.push(`
          <div class="cal-day-cell" data-date="${iso}" style="border:1px solid #E3E6F0;min-height:92px;padding:4px;cursor:pointer;background:#FFFFFF;">
            <div style="font-size:11px;font-weight:700;color:#555;margin-bottom:4px;">${d}</div>
            ${dayLessons.map((l) => `
              <div style="font-size:10px;padding:2px 4px;margin-bottom:3px;border-radius:2px;color:#fff;background:${l.is_curator_hour ? '#F6C23E' : '#4E73DF'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${escapeHtml(l.discipline_name)}">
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
        if (!ok || !window.db) return;
        const { error } = await window.db.from('schedule').delete().eq('id', id);
        if (error) {
          window.UXCore.showToast('error', 'Помилка видалення', error.message);
          return;
        }
        window.UXCore.showToast('success', 'Видалено', 'Заняття вилучено з розкладу.');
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
              <div>
                <label>Група</label>
                <select id="ms-grp" class="form-control" style="width:100%;">
                  ${state.groups.map((g) => `<option value="${escapeHtml(g.code)}" ${state.selectedGroupCode === g.code ? 'selected' : ''}>${escapeHtml(g.code)}</option>`).join('')}
                </select>
              </div>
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
      if (!window.db) {
        window.UXCore.showToast('error', 'Немає БД', "З'єднання з Supabase не встановлено.");
        return;
      }
      const isCur = backdrop.querySelector('#ms-cur-hr').checked;
      const payload = {
        group_code: backdrop.querySelector('#ms-grp').value,
        lesson_date: backdrop.querySelector('#ms-date').value,
        pair_no: Number(backdrop.querySelector('#ms-pair').value) || 1,
        discipline_name: isCur ? 'Обов’язкова кураторська година' : backdrop.querySelector('#ms-disc').value,
        is_curator_hour: isCur,
        room_or_link: backdrop.querySelector('#ms-room').value.trim(),
        teacher_name: backdrop.querySelector('#ms-teacher').value.trim()
      };
      const { error } = await window.db.from('schedule').insert(payload);
      if (error) {
        window.UXCore.showToast('error', 'Помилка збереження', error.message);
        return;
      }
      window.UXCore.showToast('success', 'Заняття призначено', `${payload.lesson_date}, пара ${payload.pair_no} (${payload.group_code}).`);
      close();
      if (typeof onSaved === 'function') onSaved();
    });
  }

  return {
    renderPlans,
    renderLms,
    renderTimetable
  };
})();
