/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Підсистема 1: Кадровий облік персоналу
 * Крок 3: Модуль 1.1 (Реєстр кураторів та перепустки) і
 *         Модуль 1.2 (Табель-графік навантаження 1С:Відділ кадрів)
 * ============================================================================
 */

window.M1Curators = (function () {
  'use strict';

  /* ------------------------------------------------------------------------
   * Довідники та локальний стан (із резервними демо-даними, якщо БД офлайн)
   * ------------------------------------------------------------------------ */
  const ROLE_LABELS = {
    head: 'Завідувач Сектору',
    senior: 'Старший студент-куратор (Координатор)',
    linear: 'Лінійний студент-куратор групи',
    helpdesk: 'Консультант HelpDesk'
  };

  const BASIS_LABELS = {
    practice: 'Навчальна / виробнича практика',
    non_formal: 'Неформальна освіта',
    volunteering: 'Волонтерська діяльність',
    staff: 'Штатний працівник'
  };

  const WORK_CODE_LABELS = {
    'Ч': 'Чергування (HelpDesk)',
    'К': 'Консультації',
    'КГ': 'Кураторська година',
    'СДО': 'Моніторинг Moodle',
    'Д': 'Документообіг',
    'В': 'Вихідний',
    'Х': 'Хвороба (заміна)',
    'С': 'Сесія куратора (заміна)'
  };

  const state = {
    curators: [],
    groups: [],
    selectedCuratorId: null,
    activeTab: 'general', // 'general' | 'groups' | 'pass'
    // Стан Модуля 1.2 (Табель 1С)
    scheduleDoc: {
      docNumber: 'ГЧ-01/27',
      docDate: new Date().toISOString().slice(0, 10),
      period: '2027-01',
      signer: 'Завідувач Підготовчого відділення ДТЕУ',
      isUnlocked: false,
      isApproved: false,
      rows: [] // [{ id, curator_id, full_name, dteu_group, role, group_code, daily_grid: { '01': 'Ч4' }, totals_json: {} }]
    }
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

  function splitFullName(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/);
    return {
      surname: parts[0] || '—',
      name: parts[1] || '—',
      patronymic: parts.slice(2).join(' ') || '—'
    };
  }

  function formatDateUA(isoDate) {
    if (!isoDate) return '—';
    const d = String(isoDate).slice(0, 10).split('-');
    if (d.length !== 3) return isoDate;
    return `${d[2]}.${d[1]}.${d[0]}`;
  }

  function generateLogin(fullName) {
    const map = {
      'а':'a','б':'b','в':'v','г':'h','ґ':'g','д':'d','е':'e','є':'ie','ж':'zh','з':'z',
      'и':'y','і':'i','ї':'i','й':'i','к':'k','л':'l','м':'m','н':'n','о':'o','п':'p',
      'р':'r','с':'s','т':'t','у':'u','ф':'f','х':'kh','ц':'ts','ч':'ch','ш':'sh','щ':'shch',
      'ь':'','ю':'iu','я':'ia'
    };
    const parts = String(fullName || 'curator').trim().toLowerCase().split(/\s+/);
    const trans = (s) => s.split('').map((ch) => (map[ch] !== undefined ? map[ch] : ch)).join('').replace(/[^a-z0-9]/g, '');
    const last = trans(parts[0] || 'curator');
    const first = parts[1] ? trans(parts[1])[0] || 'u' : 'u';
    const rand = Math.floor(10 + Math.random() * 89);
    return `${first}.${last}${rand}@dteu.edu.ua`;
  }

  function generateTempPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    let pass = 'Dteu#';
    for (let i = 0; i < 6; i++) {
      pass += chars[Math.floor(Math.random() * chars.length)];
    }
    return pass;
  }

  function generatePassNumber() {
    return String(Math.floor(100000 + Math.random() * 899999));
  }

  function getDemoCurators() {
    return [
      {
        id: 'cur-1',
        full_name: 'Ісіков Ярослав Андрійович',
        rnokpp: '3849201948',
        phone: '+380671112233',
        email: 'ya.isikov@dteu.edu.ua',
        gender: 'M',
        photo_url: '',
        faculty: 'ФТМ',
        dteu_group: 'ФТМ 3-5',
        course: 3,
        degree: 'Бакалавр',
        student_card_no: '498978',
        basis: 'practice',
        order_no: '№ 412-к/ст',
        order_date: '2026-12-01',
        valid_until: '2027-01-15',
        role: 'senior',
        pass_number: '100421',
        login: 'ya.isikov@dteu.edu.ua',
        temp_password: '********',
        assigned_groups: ['ПВ-01-Д']
      },
      {
        id: 'cur-2',
        full_name: 'Коваленко Дарина Сергіївна',
        rnokpp: '3910456721',
        phone: '+380502223344',
        email: 'd.kovalenko@dteu.edu.ua',
        gender: 'F',
        photo_url: '',
        faculty: 'ФТМ',
        dteu_group: 'ФТМ 1-5',
        course: 1,
        degree: 'Бакалавр',
        student_card_no: '512034',
        basis: 'volunteering',
        order_no: '№ 418-к/ст',
        order_date: '2026-12-05',
        valid_until: '2027-01-15',
        role: 'linear',
        pass_number: '100422',
        login: 'd.kovalenko@dteu.edu.ua',
        temp_password: '********',
        assigned_groups: ['ПВ-02-З']
      }
    ];
  }

  function getDemoGroups() {
    return [
      { id: 'grp-1', code: 'ПВ-01-Д', study_form: 'Денна', fourth_subject: 'Іноземна мова' },
      { id: 'grp-2', code: 'ПВ-02-З', study_form: 'Дистанційна', fourth_subject: 'Географія' },
      { id: 'grp-3', code: 'ПВ-03-Д', study_form: 'Денна', fourth_subject: 'Фізика' }
    ];
  }

  async function loadCuratorsFromDb() {
    if (window.db) {
      try {
        const { data, error } = await window.db
          .from('curators')
          .select('*')
          .order('created_at', { ascending: true });
        if (!error && Array.isArray(data) && data.length > 0) {
          state.curators = data;
          return;
        }
      } catch (err) {
        console.warn('[M1] Не вдалося завантажити curators з Supabase:', err);
      }
    }
    if (state.curators.length === 0) {
      state.curators = getDemoCurators();
    }
  }

  async function loadGroupsFromDb() {
    if (window.db) {
      try {
        const { data, error } = await window.db.from('groups').select('id, code, study_form, fourth_subject');
        if (!error && Array.isArray(data) && data.length > 0) {
          state.groups = data;
          return;
        }
      } catch (err) {
        console.warn('[M1] Не вдалося завантажити groups з Supabase:', err);
      }
    }
    if (state.groups.length === 0) {
      state.groups = getDemoGroups();
    }
  }

  /* ========================================================================
   * МОДУЛЬ 1.1: РЕЄСТР КУРАТОРІВ ТА ПЕРЕПУСТКИ (Master-Detail)
   * ======================================================================== */
  async function renderRegistry(container) {
    if (!container) return;
    await Promise.all([loadCuratorsFromDb(), loadGroupsFromDb()]);

    if (!state.selectedCuratorId && state.curators.length > 0) {
      state.selectedCuratorId = state.curators[0].id;
    }

    container.innerHTML = `
      <div class="master-detail-grid" id="m1-registry-grid">
        <!-- ЛІВА ПАНЕЛЬ (35%): Список кураторів Сектору -->
        <div class="box box-primary">
          <div class="box-header">
            <h3 class="box-title"><i class="fa-solid fa-users"></i> Куратори Сектору (${state.curators.length})</h3>
            <button type="button" class="btn btn-success btn-sm" id="btn-m1-add-curator">
              <i class="fa-solid fa-plus"></i> Додати куратора
            </button>
          </div>
          <div class="box-body" style="padding: 10px;">
            <input type="text" id="m1-search-curator" class="form-control" placeholder="Пошук за ПІБ, групою або роллю..." style="width: 100%; margin-bottom: 10px;" />
            <div class="table-responsive" style="max-height: 560px; overflow-y: auto;">
              <table class="table table-bordered" id="m1-curators-table">
                <thead>
                  <tr>
                    <th>ПІБ / Група</th>
                    <th>Роль</th>
                  </tr>
                </thead>
                <tbody id="m1-curators-tbody"></tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- ПРАВА ПАНЕЛЬ (65%): Профіль із 3 вкладками -->
        <div class="box box-primary" id="m1-detail-box">
          <div class="box-header">
            <h3 class="box-title" id="m1-detail-title">Профіль студента-куратора</h3>
            <div id="m1-detail-actions" style="display: flex; gap: 6px;"></div>
          </div>
          <div class="box-body">
            <ul class="nav-tabs" id="m1-profile-tabs">
              <li class="${state.activeTab === 'general' ? 'active' : ''}">
                <a href="javascript:void(0)" data-tab="general"><i class="fa-regular fa-id-badge"></i> Загальні дані та прив'язка</a>
              </li>
              <li class="${state.activeTab === 'groups' ? 'active' : ''}">
                <a href="javascript:void(0)" data-tab="groups"><i class="fa-solid fa-people-group"></i> Закріплення за групами</a>
              </li>
              <li class="${state.activeTab === 'pass' ? 'active' : ''}">
                <a href="javascript:void(0)" data-tab="pass"><i class="fa-solid fa-id-card"></i> Перепустка та облікові дані</a>
              </li>
            </ul>
            <div id="m1-tab-content"></div>
          </div>
        </div>
      </div>
    `;

    renderCuratorsList('');
    renderCuratorDetail();

    // Події
    document.getElementById('m1-search-curator').addEventListener('input', (e) => {
      renderCuratorsList(e.target.value.trim().toLowerCase());
    });

    document.getElementById('btn-m1-add-curator').addEventListener('click', () => {
      const tempId = 'new-' + Date.now();
      const newCurator = {
        id: tempId,
        isNew: true,
        full_name: '',
        rnokpp: '',
        phone: '',
        email: '',
        gender: 'M',
        photo_url: '',
        faculty: 'ФТМ',
        dteu_group: '',
        course: 1,
        degree: 'Бакалавр',
        student_card_no: '',
        basis: 'practice',
        order_no: '',
        order_date: new Date().toISOString().slice(0, 10),
        valid_until: '2027-01-15',
        role: 'linear',
        pass_number: generatePassNumber(),
        login: '',
        temp_password: generateTempPassword(),
        assigned_groups: []
      };
      state.curators.unshift(newCurator);
      state.selectedCuratorId = tempId;
      state.activeTab = 'general';
      renderCuratorsList('');
      renderCuratorDetail();
      window.UXCore.showToast('info', 'Нова картка', 'Заповніть дані та натисніть «Зберегти картку».');
    });

    document.querySelectorAll('#m1-profile-tabs a[data-tab]').forEach((tabLink) => {
      tabLink.addEventListener('click', () => {
        state.activeTab = tabLink.getAttribute('data-tab');
        document.querySelectorAll('#m1-profile-tabs li').forEach((li) => li.classList.remove('active'));
        tabLink.parentElement.classList.add('active');
        renderCuratorDetail();
      });
    });
  }

  function renderCuratorsList(query) {
    const tbody = document.getElementById('m1-curators-tbody');
    if (!tbody) return;

    const filtered = state.curators.filter((c) => {
      if (!query) return true;
      const hay = `${c.full_name} ${c.dteu_group} ${ROLE_LABELS[c.role] || c.role}`.toLowerCase();
      return hay.includes(query);
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="2" style="text-align:center;color:#888;">Записів не знайдено</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((c) => {
        const isActive = c.id === state.selectedCuratorId;
        const badgeClass =
          c.role === 'senior' ? 'badge-primary' :
          c.role === 'head' ? 'badge-danger' :
          c.role === 'helpdesk' ? 'badge-warning' : 'badge-success';
        return `
          <tr data-curator-id="${escapeHtml(c.id)}" style="cursor:pointer; ${isActive ? 'background:#E8EEF9;border-left:3px solid #4E73DF;' : ''}">
            <td>
              <div style="font-weight:700;color:#2C3E50;">${escapeHtml(c.full_name || 'Новий куратор (не збережено)')}</div>
              <div style="font-size:11px;color:#666;">${escapeHtml(c.faculty || '')} ${escapeHtml(c.dteu_group || '')}</div>
            </td>
            <td><span class="badge ${badgeClass}">${escapeHtml((ROLE_LABELS[c.role] || c.role).split(' ')[0])}</span></td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('tr[data-curator-id]').forEach((row) => {
      row.addEventListener('click', () => {
        state.selectedCuratorId = row.getAttribute('data-curator-id');
        renderCuratorsList(document.getElementById('m1-search-curator')?.value.trim().toLowerCase() || '');
        renderCuratorDetail();
      });
    });
  }

  function renderCuratorDetail() {
    const content = document.getElementById('m1-tab-content');
    const titleEl = document.getElementById('m1-detail-title');
    if (!content) return;

    const curator = state.curators.find((c) => c.id === state.selectedCuratorId);
    if (!curator) {
      content.innerHTML = '<p style="color:#777;">Оберіть куратора зі списку зліва або натисніть «+ Додати куратора».</p>';
      return;
    }

    if (titleEl) {
      titleEl.textContent = curator.full_name
        ? `Картка куратора: ${curator.full_name}`
        : 'Створення нової картки студента-куратора';
    }

    if (state.activeTab === 'general') {
      renderTabGeneral(content, curator);
    } else if (state.activeTab === 'groups') {
      renderTabGroups(content, curator);
    } else {
      renderTabPass(content, curator);
    }
  }

  function renderTabGeneral(content, c) {
    const avatarHtml = c.photo_url
      ? `<img src="${escapeHtml(c.photo_url)}" alt="Фото" style="width:100%;height:100%;object-fit:cover;" />`
      : window.UXCore.renderDefaultAvatar(c.gender || 'M');

    content.innerHTML = `
      <form id="m1-curator-form">
        <div style="display:flex; gap:16px; flex-wrap:wrap; margin-bottom:14px;">
          <!-- Блок фото / аватарки -->
          <div style="width:110px; flex-shrink:0; text-align:center;">
            <div id="m1-avatar-preview" style="width:96px;height:116px;margin:0 auto 8px;border:1px solid #C8D1DC;border-radius:3px;overflow:hidden;background:#F4F6F9;">
              ${avatarHtml}
            </div>
            <label class="btn btn-default btn-sm" style="cursor:pointer;width:100%;">
              <i class="fa-solid fa-upload"></i> Фото
              <input type="file" id="m1-photo-input" accept="image/*" style="display:none;" />
            </label>
          </div>

          <!-- Персональні дані -->
          <div style="flex:1; min-width:260px; display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:10px;">
            <div style="grid-column: 1 / -1;">
              <label for="f-fullname">ПІБ (повністю) *</label>
              <input id="f-fullname" class="form-control" style="width:100%;" required value="${escapeHtml(c.full_name)}" placeholder="Іваненко Олександр Петрович" />
            </div>
            <div>
              <label for="f-rnokpp">РНОКПП (10 цифр) *</label>
              <input id="f-rnokpp" class="form-control" style="width:100%;" maxlength="10" value="${escapeHtml(c.rnokpp)}" placeholder="3849201948" />
            </div>
            <div>
              <label for="f-phone">Контактний телефон</label>
              <input id="f-phone" class="form-control" style="width:100%;" value="${escapeHtml(c.phone)}" placeholder="+380671234567" />
            </div>
            <div>
              <label for="f-email">Корпоративна пошта (@dteu.edu.ua)</label>
              <input id="f-email" type="email" class="form-control" style="width:100%;" value="${escapeHtml(c.email)}" placeholder="name@dteu.edu.ua" />
            </div>
            <div>
              <label for="f-gender">Стать (для аватарки)</label>
              <select id="f-gender" class="form-control" style="width:100%;">
                <option value="M" ${c.gender !== 'F' ? 'selected' : ''}>Чоловіча</option>
                <option value="F" ${c.gender === 'F' ? 'selected' : ''}>Жіноча</option>
              </select>
            </div>
          </div>
        </div>

        <hr style="border:none;border-top:1px solid #EEE;margin:12px 0;" />
        <div style="font-weight:700;color:#2C3E50;margin-bottom:8px;">Академічна прив’язка в ДТЕУ</div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:12px;">
          <div>
            <label for="f-faculty">Факультет</label>
            <input id="f-faculty" class="form-control" style="width:100%;" value="${escapeHtml(c.faculty)}" placeholder="ФТМ" />
          </div>
          <div>
            <label for="f-dteu-group">Основна група ДТЕУ</label>
            <input id="f-dteu-group" class="form-control" style="width:100%;" value="${escapeHtml(c.dteu_group)}" placeholder="ФТМ 1-5" />
          </div>
          <div>
            <label for="f-course">Курс (1–6)</label>
            <input id="f-course" type="number" min="1" max="6" class="form-control" style="width:100%;" value="${escapeHtml(c.course)}" />
          </div>
          <div>
            <label for="f-degree">Освітній ступінь</label>
            <select id="f-degree" class="form-control" style="width:100%;">
              <option value="Бакалавр" ${c.degree === 'Бакалавр' ? 'selected' : ''}>Бакалавр</option>
              <option value="Магістр" ${c.degree === 'Магістр' ? 'selected' : ''}>Магістр</option>
            </select>
          </div>
          <div>
            <label for="f-student-card">№ студ. квитка</label>
            <input id="f-student-card" class="form-control" style="width:100%;" value="${escapeHtml(c.student_card_no)}" placeholder="498978" />
          </div>
        </div>

        <hr style="border:none;border-top:1px solid #EEE;margin:12px 0;" />
        <div style="font-weight:700;color:#2C3E50;margin-bottom:8px;">Нормативна підстава залучення та роль у Секторі</div>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(190px, 1fr)); gap:10px; margin-bottom:14px;">
          <div>
            <label for="f-basis">Підстава залучення</label>
            <select id="f-basis" class="form-control" style="width:100%;">
              ${Object.entries(BASIS_LABELS).map(([k, v]) => `<option value="${k}" ${c.basis === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="f-role">Роль у Секторі</label>
            <select id="f-role" class="form-control" style="width:100%;">
              ${Object.entries(ROLE_LABELS).map(([k, v]) => `<option value="${k}" ${c.role === k ? 'selected' : ''}>${v}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="f-order-no">№ наказу ректора</label>
            <input id="f-order-no" class="form-control" style="width:100%;" value="${escapeHtml(c.order_no)}" placeholder="№ 412-к/ст" />
          </div>
          <div>
            <label for="f-order-date">Дата наказу</label>
            <input id="f-order-date" type="date" class="form-control" style="width:100%;" value="${escapeHtml(c.order_date)}" />
          </div>
          <div>
            <label for="f-valid-until">Термін дії повноважень</label>
            <input id="f-valid-until" type="date" class="form-control" style="width:100%;" value="${escapeHtml(c.valid_until || '2027-01-15')}" />
          </div>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <button type="submit" class="btn btn-success">
            <i class="fa-solid fa-floppy-disk"></i> Зберегти картку куратора
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-goto-pass">
            <i class="fa-solid fa-id-card"></i> Перейти до перепустки
          </button>
        </div>
      </form>
    `;

    // Завантаження фото в Supabase Storage (dteu-docs/avatars/)
    document.getElementById('m1-photo-input').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        if (window.db && window.db.storage) {
          const ext = file.name.split('.').pop();
          const path = `avatars/${c.id}_${Date.now()}.${ext}`;
          const { error } = await window.db.storage.from('dteu-docs').upload(path, file, { upsert: true });
          if (error) throw error;
          const { data: pub } = window.db.storage.from('dteu-docs').getPublicUrl(path);
          c.photo_url = pub.publicUrl;
          window.UXCore.showToast('success', 'Фото завантажено', 'Збережено у Supabase Storage (dteu-docs/avatars/).');
        } else {
          // Локальний прев’ю-режим без БД
          c.photo_url = URL.createObjectURL(file);
          window.UXCore.showToast('info', 'Офлайн-прев’ю', 'Фото підставлено локально (підключіть Supabase URL для хмарного збереження).');
        }
        document.getElementById('m1-avatar-preview').innerHTML =
          `<img src="${escapeHtml(c.photo_url)}" alt="Фото" style="width:100%;height:100%;object-fit:cover;" />`;
      } catch (err) {
        window.UXCore.showToast('error', 'Помилка фото', err.message || 'Не вдалося завантажити файл.');
      }
    });

    document.getElementById('f-gender').addEventListener('change', (e) => {
      c.gender = e.target.value;
      if (!c.photo_url) {
        document.getElementById('m1-avatar-preview').innerHTML = window.UXCore.renderDefaultAvatar(c.gender);
      }
    });

    document.getElementById('btn-goto-pass').addEventListener('click', () => {
      state.activeTab = 'pass';
      document.querySelectorAll('#m1-profile-tabs li').forEach((li) => li.classList.remove('active'));
      document.querySelector('#m1-profile-tabs a[data-tab="pass"]')?.parentElement?.classList.add('active');
      renderCuratorDetail();
    });

    document.getElementById('m1-curator-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fullName = document.getElementById('f-fullname').value.trim();
      const rnokpp = document.getElementById('f-rnokpp').value.trim();
      const orderDate = document.getElementById('f-order-date').value;

      if (!fullName) {
        window.UXCore.showToast('error', 'Помилка валідації', 'Вкажіть ПІБ куратора.');
        return;
      }
      if (rnokpp && !/^\d{10}$/.test(rnokpp)) {
        window.UXCore.showToast('error', 'Помилка валідації', 'РНОКПП має містити рівно 10 цифр.');
        return;
      }
      if (orderDate && !window.UXCore.validateDateNotFuture(orderDate)) {
        window.UXCore.showToast('error', 'Помилка дати', 'Дата наказу не може перевищувати поточну календарну дату.');
        return;
      }

      const wasNew = Boolean(c.isNew);
      c.full_name = fullName;
      c.rnokpp = rnokpp;
      c.phone = document.getElementById('f-phone').value.trim();
      c.email = document.getElementById('f-email').value.trim() || generateLogin(fullName);
      c.gender = document.getElementById('f-gender').value;
      c.faculty = document.getElementById('f-faculty').value.trim();
      c.dteu_group = document.getElementById('f-dteu-group').value.trim();
      c.course = Number(document.getElementById('f-course').value) || 1;
      c.degree = document.getElementById('f-degree').value;
      c.student_card_no = document.getElementById('f-student-card').value.trim();
      c.basis = document.getElementById('f-basis').value;
      c.role = document.getElementById('f-role').value;
      c.order_no = document.getElementById('f-order-no').value.trim();
      c.order_date = orderDate;
      c.valid_until = document.getElementById('f-valid-until').value || '2027-01-15';

      if (wasNew || !c.login) {
        c.login = c.email;
        c.temp_password = c.temp_password || generateTempPassword();
        c.pass_number = c.pass_number || generatePassNumber();
      }

      // Збереження в Supabase
      if (window.db) {
        try {
          const payload = {
            full_name: c.full_name,
            rnokpp: c.rnokpp,
            phone: c.phone,
            email: c.email,
            faculty: c.faculty,
            dteu_group: c.dteu_group,
            course: c.course,
            degree: c.degree,
            student_card_no: c.student_card_no,
            basis_type: c.basis,
            order_no: c.order_no,
            order_date: c.order_date || null,
            valid_until: c.valid_until || null,
            role: c.role,
            pass_number: c.pass_number,
            photo_url: c.photo_url || null
          };
          if (wasNew) {
            const { data, error } = await window.db.from('curators').insert(payload).select().single();
            if (error) throw error;
            if (data && data.id) {
              c.id = data.id;
              state.selectedCuratorId = data.id;
            }
          } else {
            const { error } = await window.db.from('curators').update(payload).eq('id', c.id);
            if (error) throw error;
          }
          delete c.isNew;
          window.UXCore.showToast('success', 'Збережено в Supabase', 'Картку куратора успішно оновлено.');
        } catch (err) {
          delete c.isNew;
          window.UXCore.showToast('warning', 'Збережено локально', `БД відповіла помилкою: ${err.message}`);
        }
      } else {
        delete c.isNew;
        window.UXCore.showToast(
          'success',
          wasNew ? 'Профіль створено' : 'Дані оновлено',
          `Логін: ${c.login} | Тимчасовий пароль згенеровано у вкладці «Перепустка».`
        );
      }

      renderCuratorsList('');
      renderCuratorDetail();
    });
  }

  function renderTabGroups(content, c) {
    const assigned = Array.isArray(c.assigned_groups) ? c.assigned_groups : [];
    content.innerHTML = `
      <p style="color:#555;margin-top:0;">
        Модель закріплення: <strong>«1 куратор — 1 група»</strong> (або тимчасова заміна на період хвороби/сесії).
      </p>
      <table class="table table-bordered">
        <thead>
          <tr>
            <th style="width:40px;text-align:center;">Закр.</th>
            <th>Шифр групи 0 курсу</th>
            <th>Форма навчання</th>
            <th>4-й предмет НМТ</th>
          </tr>
        </thead>
        <tbody>
          ${state.groups.map((g) => {
            const checked = assigned.includes(g.code) ? 'checked' : '';
            return `
              <tr>
                <td style="text-align:center;">
                  <input type="checkbox" class="m1-grp-check" value="${escapeHtml(g.code)}" ${checked} />
                </td>
                <td><strong>${escapeHtml(g.code)}</strong></td>
                <td>${escapeHtml(g.study_form || '—')}</td>
                <td>${escapeHtml(g.fourth_subject || '—')}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      <div style="margin-top:12px;">
        <button type="button" class="btn btn-success btn-sm" id="btn-save-curator-groups">
          <i class="fa-solid fa-check"></i> Зберегти закріплення груп
        </button>
      </div>
    `;

    document.getElementById('btn-save-curator-groups').addEventListener('click', () => {
      const selected = Array.from(content.querySelectorAll('.m1-grp-check:checked')).map((el) => el.value);
      c.assigned_groups = selected;
      window.UXCore.showToast('success', 'Групи оновлено', `Закріплено за куратором: ${selected.join(', ') || 'немає'}`);
    });
  }

  function renderTabPass(content, c) {
    const fio = splitFullName(c.full_name);
    const passNo = c.pass_number || generatePassNumber();
    const avatarHtml = c.photo_url
      ? `<img src="${escapeHtml(c.photo_url)}" alt="Фото" />`
      : window.UXCore.renderDefaultAvatar(c.gender || 'M');

    content.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; gap:20px; align-items:flex-start;">
        <!-- HTML-макет перепустки співробітника Сектору (.id-card) -->
        <div>
          <div id="curator-pass-card" class="id-card">
            <div class="card-sidebar">
              <img src="assets/emblem-dteu.png" alt="Герб ДТЕУ" class="emblem" onerror="this.style.visibility='hidden';" />
              <svg id="card-barcode"></svg>
            </div>
            <div class="card-body">
              <div class="university-title">
                ДЕРЖАВНИЙ ТОРГОВЕЛЬНО-<br>ЕКОНОМІЧНИЙ УНІВЕРСИТЕТ
              </div>
              <div class="doc-number">
                ПЕРЕПУСТКА СПІВРОБІТНИКА № <span id="val-number">${escapeHtml(passNo)}</span>
              </div>
              <div class="card-content">
                <table class="info-table">
                  <tr><td class="label">Прізвище</td><td class="val">${escapeHtml(fio.surname)}</td></tr>
                  <tr><td class="label">Ім'я</td><td class="val">${escapeHtml(fio.name)}</td></tr>
                  <tr><td class="label">По батькові</td><td class="val">${escapeHtml(fio.patronymic)}</td></tr>
                  <tr><td class="label">Підрозділ</td><td class="val">Сектор студентського кураторства (Підготовче відділення)</td></tr>
                  <tr><td class="label">Посада</td><td class="val">${escapeHtml(ROLE_LABELS[c.role] || c.role)}</td></tr>
                  <tr><td class="label">Дійсна до</td><td class="val">${escapeHtml(formatDateUA(c.valid_until || '2027-01-15'))}</td></tr>
                </table>
                <div class="photo-box" id="val-photo">${avatarHtml}</div>
              </div>
            </div>
          </div>

          <div style="margin-top:12px; display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" id="btn-export-pass-png">
              <i class="fa-solid fa-image"></i> Зберегти перепустку у PNG
            </button>
            <button type="button" class="btn btn-default btn-sm" id="btn-print-pass">
              <i class="fa-solid fa-print"></i> Друк перепустки
            </button>
          </div>
        </div>

        <!-- Згенеровані облікові дані для входу в ІАС -->
        <div class="box box-success" style="flex:1; min-width:240px; margin:0;">
          <div class="box-header">
            <h4 class="box-title"><i class="fa-solid fa-key"></i> Облікові дані доступу</h4>
          </div>
          <div class="box-body">
            <div style="margin-bottom:8px;">
              <label>Корпоративний логін:</label>
              <input class="form-control" readonly style="width:100%;" value="${escapeHtml(c.login || c.email || '—')}" />
            </div>
            <div style="margin-bottom:8px;">
              <label>Тимчасовий пароль:</label>
              <input class="form-control" readonly style="width:100%;font-family:monospace;" value="${escapeHtml(c.temp_password || '********')}" />
            </div>
            <div style="font-size:11.5px;color:#666;">
              Передайте ці дані куратору для першого входу в систему «ІАС ДТЕУ: Відкритий шлях».
            </div>
          </div>
        </div>
      </div>
    `;

    // Рендеримо вертикальний штрихкод CODE128 через JsBarcode
    if (window.JsBarcode) {
      try {
        window.JsBarcode('#card-barcode', String(passNo), {
          format: 'CODE128',
          displayValue: false,
          margin: 2,
          width: 1.4,
          height: 30,
          lineColor: '#000000'
        });
      } catch (err) {
        console.warn('[M1] JsBarcode error:', err);
      }
    }

    document.getElementById('btn-export-pass-png').addEventListener('click', async () => {
      const cardEl = document.getElementById('curator-pass-card');
      if (!cardEl || !window.html2canvas) {
        window.UXCore.showToast('error', 'Експорт недоступний', 'Бібліотека html2canvas не завантажена.');
        return;
      }
      try {
        const canvas = await window.html2canvas(cardEl, { scale: 3, backgroundColor: '#FFFFFF' });
        const link = document.createElement('a');
        link.download = `perepustka_${passNo}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        window.UXCore.showToast('success', 'PNG сформовано', `Збережено файл perepustka_${passNo}.png`);
      } catch (err) {
        window.UXCore.showToast('error', 'Помилка PNG', err.message || 'Не вдалося експортувати картку.');
      }
    });

    document.getElementById('btn-print-pass').addEventListener('click', () => {
      window.print();
    });
  }

  /* ========================================================================
   * МОДУЛЬ 1.2: КОНСТРУКТОР ГРАФІКА ЧЕРГУВАНЬ (Формат 1С:Відділ кадрів)
   * ======================================================================== */
  function getDaysInMonth(periodStr) {
    const [y, m] = String(periodStr || '2027-01').split('-').map(Number);
    const totalDays = new Date(y, m, 0).getDate();
    const days = [];
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(y, m - 1, d);
      const dow = dateObj.getDay(); // 0=Нд, 6=Сб
      days.push({
        num: String(d).padStart(2, '0'),
        dow,
        isWeekend: dow === 0 || dow === 6,
        isDeadline15: m === 1 && d === 15
      });
    }
    return days;
  }

  function parseWorkCell(raw) {
    const val = String(raw || '').trim().toUpperCase();
    if (!val) return { code: '', hours: 0, isAbsence: false };
    const match = val.match(/^([А-ЯІЇЄҐA-Z]+)\s*(\d*(?:\.\d+)?)?$/);
    if (!match) return { code: val, hours: 0, isAbsence: false };
    const code = match[1];
    const hours = match[2] ? parseFloat(match[2]) : 0;
    const isAbsence = code === 'Х' || code === 'С';
    return { code, hours, isAbsence };
  }

  function computeRowTotals(row) {
    const totals = { total: 0, Ч: 0, К: 0, КГ: 0, СДО: 0, Д: 0 };
    Object.values(row.daily_grid || {}).forEach((cellVal) => {
      const { code, hours } = parseWorkCell(cellVal);
      if (hours > 0) {
        totals.total += hours;
        if (totals[code] !== undefined) totals[code] += hours;
      }
    });
    row.totals_json = totals;
    return totals;
  }

  async function renderSchedule1C(container) {
    if (!container) return;
    await Promise.all([loadCuratorsFromDb(), loadGroupsFromDb()]);

    if (state.scheduleDoc.rows.length === 0) {
      state.scheduleDoc.rows = state.curators.map((c) => ({
        id: 'sch-' + c.id,
        curator_id: c.id,
        full_name: c.full_name,
        dteu_group: c.dteu_group || c.faculty || '',
        role: c.role,
        group_code: (c.assigned_groups && c.assigned_groups[0]) || 'ПВ-01-Д',
        daily_grid: {},
        totals_json: { total: 0, Ч: 0, К: 0, КГ: 0, СДО: 0, Д: 0 }
      }));
    }

    const doc = state.scheduleDoc;
    const days = getDaysInMonth(doc.period);

    container.innerHTML = `
      <!-- 1. Шапка документа-розпорядження (Gatekeeping) -->
      <div class="box box-primary">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-file-signature"></i> Реквізити документа-розпорядження (1С:Відділ кадрів)</h3>
          <span class="badge ${doc.isApproved ? 'badge-danger' : doc.isUnlocked ? 'badge-success' : 'badge-warning'}">
            ${doc.isApproved ? 'ЗАТВЕРДЖЕНО' : doc.isUnlocked ? 'РОЗБЛОКОВАНО ДЛЯ ВВЕДЕННЯ' : 'ОЧІКУЄ ФОРМУВАННЯ'}
          </span>
        </div>
        <div class="box-body" style="display:flex; flex-wrap:wrap; gap:12px; align-items:flex-end;">
          <div class="toolbar-group">
            <label for="s1c-doc-no">Номер документа</label>
            <input id="s1c-doc-no" class="form-control" style="width:120px;" value="${escapeHtml(doc.docNumber)}" />
          </div>
          <div class="toolbar-group">
            <label for="s1c-doc-date">Дата складання</label>
            <input id="s1c-doc-date" type="date" class="form-control" value="${escapeHtml(doc.docDate)}" />
          </div>
          <div class="toolbar-group">
            <label for="s1c-period">Розрахунковий період</label>
            <input id="s1c-period" type="month" class="form-control" value="${escapeHtml(doc.period)}" />
          </div>
          <div class="toolbar-group" style="flex:1; min-width:220px;">
            <label for="s1c-signer">Підписант (гриф ЗАТВЕРДЖУЮ)</label>
            <input id="s1c-signer" class="form-control" style="width:100%;" value="${escapeHtml(doc.signer)}" />
          </div>
          <button type="button" class="btn btn-warning" id="btn-s1c-unlock">
            <i class="fa-solid fa-lock-open"></i> Сформувати та розблокувати табель
          </button>
        </div>
      </div>

      <!-- 2. Панель інструментів 1С (Toolbar) -->
      <div class="toolbar" id="s1c-toolbar">
        <button type="button" class="btn btn-success btn-sm" id="btn-s1c-add-row" data-gate="true">
          <i class="fa-solid fa-user-plus"></i> Додати куратора із реєстру
        </button>

        <div class="toolbar-group" style="flex-direction:row; align-items:center; gap:6px;">
          <select id="s1c-template-select" class="form-control" style="height:28px;font-size:12px;" data-gate="true">
            <option value="">Автозаповнення 1С...</option>
            <option value="admission">Шаблон вступної кампанії до 15.01.2027 (Ч4 / К4)</option>
            <option value="semester">Шаблон навчального тижня (Пн–Пт: К2 / СДО2 / КГ2)</option>
            <option value="clear">Очистити сітку</option>
          </select>
          <button type="button" class="btn btn-primary btn-sm" id="btn-s1c-apply-tpl" data-gate="true">Застосувати</button>
        </div>

        <button type="button" class="btn btn-default btn-sm" id="btn-s1c-check-limits" data-gate="true">
          <i class="fa-solid fa-gauge-high"></i> Контроль лімітів годин
        </button>

        <div style="margin-left:auto; display:flex; gap:8px; flex-wrap:wrap;">
          <button type="button" class="btn btn-danger btn-sm" id="btn-s1c-approve" data-gate="true">
            <i class="fa-solid fa-stamp"></i> Затвердити графік
          </button>
          <button type="button" class="btn btn-default btn-sm" id="btn-s1c-export-word">
            <i class="fa-solid fa-file-word"></i> Експорт у Word (.doc)
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="btn-s1c-send-sed">
            <i class="fa-solid fa-paper-plane"></i> Передати в СЕД (Модуль 5.4)
          </button>
        </div>
      </div>

      <!-- 3. Матрична таблиця табеля 1С -->
      <div class="box box-primary" id="s1c-grid-container">
        <div class="box-header">
          <h3 class="box-title"><i class="fa-solid fa-table"></i> Табель-графік чергувань та навантаження (${escapeHtml(doc.period)})</h3>
          <div style="font-size:11px; color:#666;">
            Коди: <b>Ч4</b> чергування | <b>К2</b> консультації | <b>КГ2</b> кур. година | <b>СДО2</b> Moodle | <b>Д4</b> документообіг | <b>В</b> вихідний | <b>Х</b>/<b>С</b> заміна
          </div>
        </div>
        <div class="box-body" style="padding:0;">
          <div class="table-responsive">
            <table class="table table-bordered" id="s1c-matrix-table" style="font-size:12px;">
              <thead>
                <tr>
                  <th class="sticky-col" style="min-width:36px;text-align:center;">№</th>
                  <th class="sticky-col-2" style="min-width:190px;">ПІБ куратора / Група ДТЕУ</th>
                  <th style="min-width:120px;">Посада / Група 0 курсу</th>
                  ${days.map((d) => `
                    <th class="${d.isWeekend ? 'cell-weekend' : d.isDeadline15 ? 'cell-deadline' : ''}" style="min-width:46px;text-align:center;padding:4px;">
                      ${d.num}
                    </th>
                  `).join('')}
                  <th style="min-width:130px;text-align:center;">Всього год.<br><small>Ч / К / КГ / СДО / Д</small></th>
                  <th style="min-width:74px;text-align:center;">Дії</th>
                </tr>
              </thead>
              <tbody id="s1c-matrix-tbody"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    renderScheduleRows(days);

    // Застосування Gatekeeping (блокування таблиці до натискання жовтої кнопки)
    window.UXCore.applyGatekeeping('#s1c-grid-container', doc.isUnlocked && !doc.isApproved);
    window.UXCore.applyGatekeeping('#s1c-toolbar', doc.isUnlocked && !doc.isApproved);

    // Події шапки
    document.getElementById('btn-s1c-unlock').addEventListener('click', () => {
      doc.docNumber = document.getElementById('s1c-doc-no').value.trim() || 'ГЧ-01/27';
      doc.docDate = document.getElementById('s1c-doc-date').value;
      doc.period = document.getElementById('s1c-period').value || '2027-01';
      doc.signer = document.getElementById('s1c-signer').value.trim();

      doc.isUnlocked = true;
      doc.isApproved = false;
      window.UXCore.showToast('success', 'Табель розблоковано', `Період ${doc.period} активний для інлайн-редагування.`);
      renderSchedule1C(container);
    });

    document.getElementById('btn-s1c-add-row').addEventListener('click', () => {
      const available = state.curators.find((c) => !doc.rows.some((r) => r.curator_id === c.id));
      if (!available) {
        window.UXCore.showToast('info', 'Усі куратори додані', 'Усі активні куратори з реєстру вже присутні в табелі.');
        return;
      }
      doc.rows.push({
        id: 'sch-' + available.id,
        curator_id: available.id,
        full_name: available.full_name,
        dteu_group: available.dteu_group || '',
        role: available.role,
        group_code: (available.assigned_groups && available.assigned_groups[0]) || 'ПВ-01-Д',
        daily_grid: {},
        totals_json: { total: 0, Ч: 0, К: 0, КГ: 0, СДО: 0, Д: 0 }
      });
      renderScheduleRows(days);
      window.UXCore.showToast('success', 'Рядок додано', available.full_name);
    });

    document.getElementById('btn-s1c-apply-tpl').addEventListener('click', () => {
      const tpl = document.getElementById('s1c-template-select').value;
      if (!tpl) return;
      doc.rows.forEach((row) => {
        row.daily_grid = {};
        if (tpl === 'clear') {
          computeRowTotals(row);
          return;
        }
        days.forEach((d) => {
          const dayNum = parseInt(d.num, 10);
          if (d.isWeekend) {
            row.daily_grid[d.num] = 'В';
          } else if (tpl === 'admission' && dayNum <= 15) {
            row.daily_grid[d.num] = dayNum % 2 === 0 ? 'К4' : 'Ч4';
          } else if (tpl === 'semester') {
            if (d.dow === 3) row.daily_grid[d.num] = 'КГ2';
            else if (d.dow === 2 || d.dow === 4) row.daily_grid[d.num] = 'СДО2';
            else row.daily_grid[d.num] = 'К2';
          }
        });
        computeRowTotals(row);
      });
      renderScheduleRows(days);
      window.UXCore.showToast('success', 'Автозаповнення 1С', 'Шаблон успішно застосовано до сітки табеля.');
    });

    document.getElementById('btn-s1c-check-limits').addEventListener('click', () => {
      const weeklyLimit = doc.period === '2027-01' ? 30 : 20;
      const monthlyLimit = weeklyLimit * 4;
      let exceeded = 0;

      doc.rows.forEach((row) => {
        const totals = computeRowTotals(row);
        const cell = document.getElementById(`total-${row.id}`);
        if (totals.total > monthlyLimit) {
          exceeded++;
          if (cell) cell.style.backgroundColor = '#FADBD8';
        } else if (cell) {
          cell.style.backgroundColor = '';
        }
      });

      if (exceeded > 0) {
        window.UXCore.showToast('error', 'Перевищення ліміту', `Виявлено ${exceeded} рядків із перевищенням норми (${monthlyLimit} год./міс.).`);
      } else {
        window.UXCore.showToast('success', 'Ліміти в нормі', `Усі куратори в межах санітарної норми (${monthlyLimit} год./міс.).`);
      }
    });

    document.getElementById('btn-s1c-approve').addEventListener('click', async () => {
      const ok = await window.UXCore.confirmAction(
        `Затвердити табель-графік ${doc.docNumber} за період ${doc.period}? Після затвердження редагування буде заблоковано.`,
        'Затвердження графіка'
      );
      if (!ok) return;
      doc.isApproved = true;
      window.UXCore.showToast('success', 'Затверджено', 'Графік зафіксовано. Доступні експорт у Word та передача в СЕД.');
      renderSchedule1C(container);
    });

    document.getElementById('btn-s1c-export-word').addEventListener('click', () => {
      exportScheduleToWord(doc, days);
    });

    document.getElementById('btn-s1c-send-sed').addEventListener('click', async () => {
      await sendScheduleToSed(doc);
    });
  }

  function renderScheduleRows(days) {
    const tbody = document.getElementById('s1c-matrix-tbody');
    if (!tbody) return;
    const doc = state.scheduleDoc;

    tbody.innerHTML = doc.rows
      .map((row, idx) => {
        const totals = computeRowTotals(row);
        let hasAbsence = false;

        const dayCells = days
          .map((d) => {
            const val = row.daily_grid[d.num] || '';
            const parsed = parseWorkCell(val);
            if (parsed.isAbsence) hasAbsence = true;

            const cls = parsed.isAbsence
              ? 'cell-warning'
              : d.isWeekend
                ? 'cell-weekend'
                : d.isDeadline15
                  ? 'cell-deadline'
                  : '';

            return `
              <td class="${cls}" style="padding:2px;text-align:center;">
                <input
                  type="text"
                  class="inline-input s1c-cell-input"
                  data-row-id="${escapeHtml(row.id)}"
                  data-day="${d.num}"
                  value="${escapeHtml(val)}"
                  style="width:42px;height:24px;font-size:11px;padding:1px;"
                />
              </td>
            `;
          })
          .join('');

        return `
          <tr>
            <td class="sticky-col" style="text-align:center;">${idx + 1}</td>
            <td class="sticky-col-2">
              <strong>${escapeHtml(row.full_name)}</strong>
              <div style="font-size:10.5px;color:#666;">${escapeHtml(row.dteu_group)}</div>
            </td>
            <td>
              <div style="font-size:11px;">${escapeHtml((ROLE_LABELS[row.role] || row.role).split(' ')[0])}</div>
              <span class="badge badge-primary">${escapeHtml(row.group_code)}</span>
            </td>
            ${dayCells}
            <td id="total-${escapeHtml(row.id)}" style="text-align:center;font-weight:700;">
              <div>${totals.total} год.</div>
              <div style="font-size:10px;color:#555;font-weight:400;">
                ${totals.Ч}/${totals.К}/${totals.КГ}/${totals.СДО}/${totals.Д}
              </div>
            </td>
            <td style="text-align:center;">
              <button
                type="button"
                class="btn-flag btn-flag-warning btn-s1c-replace"
                data-row-id="${escapeHtml(row.id)}"
                title="Оформити тимчасову заміну"
                style="${hasAbsence ? '' : 'opacity:0.45;'}"
              >Заміна</button>
            </td>
          </tr>
        `;
      })
      .join('');

    // Прив'язка інлайн-автозбереження (onBlur) через UXCore
    tbody.querySelectorAll('.s1c-cell-input').forEach((input) => {
      window.UXCore.bindInlineAutoSave(
        input,
        (val) => {
          if (!val) return { valid: true };
          const ok = /^(Ч|К|КГ|СДО|Д|В|Х|С)\d*$/i.test(val.trim());
          return ok
            ? { valid: true }
            : { valid: false, error: 'Допустимі коди: Ч4, К2, КГ2, СДО2, Д4, В, Х, С' };
        },
        async (val) => {
          const rowId = input.getAttribute('data-row-id');
          const day = input.getAttribute('data-day');
          const row = doc.rows.find((r) => r.id === rowId);
          if (!row) return;

          const norm = val.toUpperCase().trim();
          row.daily_grid[day] = norm;
          const totals = computeRowTotals(row);

          const totalCell = document.getElementById(`total-${row.id}`);
          if (totalCell) {
            totalCell.innerHTML = `
              <div>${totals.total} год.</div>
              <div style="font-size:10px;color:#555;font-weight:400;">
                ${totals.Ч}/${totals.К}/${totals.КГ}/${totals.СДО}/${totals.Д}
              </div>
            `;
          }

          if (parseWorkCell(norm).isAbsence) {
            input.parentElement.classList.add('cell-warning');
          } else {
            input.parentElement.classList.remove('cell-warning');
          }

          // Синхронізація в Supabase (таблиця curator_schedules)
          if (window.db) {
            await window.db.from('curator_schedules').upsert({
              curator_id: row.curator_id,
              period: doc.period,
              daily_grid: row.daily_grid,
              totals_json: row.totals_json
            });
          }
        }
      );
    });

    // Кнопка тимчасової заміни
    tbody.querySelectorAll('.btn-s1c-replace').forEach((btn) => {
      btn.addEventListener('click', () => {
        openReplacementModal(btn.getAttribute('data-row-id'), days);
      });
    });
  }

  function openReplacementModal(sourceRowId, days) {
    const doc = state.scheduleDoc;
    const sourceRow = doc.rows.find((r) => r.id === sourceRowId);
    if (!sourceRow) return;

    const candidates = doc.rows.filter((r) => r.id !== sourceRowId);
    if (candidates.length === 0) {
      window.UXCore.showToast('warning', 'Немає резерву', 'Додайте ще одного куратора для оформлення заміни.');
      return;
    }

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-dialog modal-sm">
        <div class="modal-header">
          <h4 class="modal-title">Тимчасова заміна куратора</h4>
          <button type="button" class="modal-close">&times;</button>
        </div>
        <div class="modal-body">
          <div style="margin-bottom:8px;">Заміна за: <strong>${escapeHtml(sourceRow.full_name)}</strong></div>
          <div style="margin-bottom:10px;">
            <label>Резервний куратор</label>
            <select id="rep-target" class="form-control" style="width:100%;">
              ${candidates.map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.full_name)}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex; gap:10px;">
            <div style="flex:1;">
              <label>День місяця</label>
              <select id="rep-day" class="form-control" style="width:100%;">
                ${days.map((d) => `<option value="${d.num}">${d.num}</option>`).join('')}
              </select>
            </div>
            <div style="flex:1;">
              <label>К-сть годин (Ч)</label>
              <input id="rep-hours" type="number" min="1" max="12" value="4" class="form-control" style="width:100%;" />
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-default btn-sm modal-cancel">Скасувати</button>
          <button type="button" class="btn btn-primary btn-sm" id="rep-confirm">Призначити заміну</button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    const close = () => backdrop.remove();
    backdrop.querySelector('.modal-close').addEventListener('click', close);
    backdrop.querySelector('.modal-cancel').addEventListener('click', close);

    backdrop.querySelector('#rep-confirm').addEventListener('click', () => {
      const targetId = backdrop.querySelector('#rep-target').value;
      const day = backdrop.querySelector('#rep-day').value;
      const hours = Number(backdrop.querySelector('#rep-hours').value) || 4;
      const targetRow = doc.rows.find((r) => r.id === targetId);
      if (targetRow) {
        targetRow.daily_grid[day] = `Ч${hours}`;
        computeRowTotals(targetRow);
        renderScheduleRows(days);
        window.UXCore.showToast('success', 'Заміну оформлено', `Додано Ч${hours} на ${day} для ${targetRow.full_name}`);
      }
      close();
    });
  }

  function exportScheduleToWord(doc, days) {
    const html = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          body { font-family: 'Times New Roman', serif; font-size: 11pt; color: #000; }
          table { border-collapse: collapse; width: 100%; margin-top: 10px; font-size: 8pt; }
          th, td { border: 1px solid #000; padding: 2px 3px; text-align: center; }
          .left { text-align: left; }
          .stamp { width: 45%; font-size: 10pt; }
          .approve { width: 45%; text-align: right; font-size: 10pt; }
        </style>
      </head>
      <body>
        <table style="border:none;margin:0;">
          <tr style="border:none;">
            <td class="stamp" style="border:none;text-align:left;">
              <strong>ДЕРЖАВНИЙ ТОРГОВЕЛЬНО-ЕКОНОМІЧНИЙ УНІВЕРСИТЕТ</strong><br>
              Підготовче відділення<br>
              Сектор студентського кураторства<br>
              № ${escapeHtml(doc.docNumber)} від ${escapeHtml(formatDateUA(doc.docDate))}
            </td>
            <td class="approve" style="border:none;text-align:right;">
              <strong>ЗАТВЕРДЖУЮ</strong><br>
              ${escapeHtml(doc.signer)}<br><br>
              ___________________ / _________________ /<br>
              «____» ______________ ${new Date().getFullYear()} р.
            </td>
          </tr>
        </table>
        <h3 style="text-align:center;margin:10px 0;">
          ГРАФІК ЧЕРГУВАНЬ ТА ПЛАН НАВАНТАЖЕННЯ СТУДЕНТІВ-КУРАТОРІВ<br>
          за ${escapeHtml(doc.period)}
        </h3>
        <table>
          <thead>
            <tr>
              <th>№</th>
              <th>ПІБ куратора / Група ДТЕУ</th>
              <th>Група 0 к.</th>
              ${days.map((d) => `<th>${d.num}</th>`).join('')}
              <th>Всього год.</th>
            </tr>
          </thead>
          <tbody>
            ${doc.rows.map((r, i) => `
              <tr>
                <td>${i + 1}</td>
                <td class="left">${escapeHtml(r.full_name)} (${escapeHtml(r.dteu_group)})</td>
                <td>${escapeHtml(r.group_code)}</td>
                ${days.map((d) => `<td>${escapeHtml(r.daily_grid[d.num] || '')}</td>`).join('')}
                <td><strong>${(r.totals_json && r.totals_json.total) || 0}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <table style="border:none;margin-top:24px;font-size:10pt;">
          <tr>
            <td style="border:none;text-align:left;">Склав: Старший студент-куратор _____________</td>
            <td style="border:none;text-align:right;">Погоджено: Завідувач Сектору _____________</td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `grafik_${doc.docNumber.replace(/[^\w-]/g, '_')}_${doc.period}.doc`;
    a.click();
    URL.revokeObjectURL(url);
    window.UXCore.showToast('success', 'Word сформовано', 'Експортовано ландшафтний документ А4 за ДСТУ 4163:2020.');
  }

  async function sendScheduleToSed(doc) {
    const payload = {
      reg_index: doc.docNumber,
      doc_date: doc.docDate,
      doc_type: 'Графік',
      title: `Графік чергувань та план навантаження студентів-кураторів за ${doc.period}`,
      recipient: 'Підготовче відділення ДТЕУ',
      signer: doc.signer,
      status: 'signing'
    };

    if (window.db) {
      try {
        const { error } = await window.db.from('sector_documents').insert(payload);
        if (error) throw error;
        window.UXCore.showToast('success', 'Передано в СЕД', 'Документ зареєстровано у Модулі 5.4 зі статусом «Очікує підпису».');
        return;
      } catch (err) {
        window.UXCore.showToast('warning', 'СЕД (офлайн)', `Не вдалося записати в Supabase: ${err.message}`);
        return;
      }
    }
    window.UXCore.showToast('info', 'Передано в СЕД (демо)', `Створено картку ${doc.docNumber} зі статусом «Очікує підпису».`);
  }

  /* Публічний API модуля */
  return {
    renderRegistry,
    renderSchedule1C
  };
})();
