/**
 * ============================================================================
 * ІАС «ДТЕУ: Відкритий шлях» — Клієнт бази даних Supabase та менеджер ролей
 * Крок 2: Підключення PostgreSQL + Storage та RBAC-контекст
 * ============================================================================
 */

// Вставте сюди ваш Project URL із налаштувань Supabase:
// Project Settings -> API -> Project URL
const SUPABASE_URL = 'https://ordeaqeqnnaitnnjmdof.supabase.co';
const SUPABASE_KEY = 'sb_publishable_kjsLhQ2aFhPkyKDUvaZD1Q_EoSSZPfe';

/**
 * Довідник ролей системи (за замовчуванням — senior_curator)
 */
const SYSTEM_ROLES = {
  senior_curator: {
    code: 'senior_curator',
    label: 'Старший студент-куратор — Повний доступ',
    shortLabel: 'Старший студент-куратор',
    userName: 'Ісіков Я. А.',
    fullAccess: true
  },
  head_sector: {
    code: 'head_sector',
    label: 'Завідувач Сектору / ПВ',
    shortLabel: 'Завідувач Сектору / ПВ',
    userName: 'Іваненко О. П.',
    fullAccess: true
  },
  line_curator: {
    code: 'line_curator',
    label: 'Лінійний куратор',
    shortLabel: 'Лінійний куратор',
    userName: 'Коваленко Д. С.',
    fullAccess: false
  },
  teacher: {
    code: 'teacher',
    label: 'Викладач',
    shortLabel: 'Викладач',
    userName: 'Петренко М. І.',
    fullAccess: false
  },
  student: {
    code: 'student',
    label: 'Слухач 0 курсу',
    shortLabel: 'Слухач 0 курсу',
    userName: 'Бондар А. В.',
    fullAccess: false
  }
};

// Глобальна поточна роль (за замовчуванням — Старший студент-куратор)
window.currentRole = localStorage.getItem('dteu_ias_role') || 'senior_curator';
if (!SYSTEM_ROLES[window.currentRole]) {
  window.currentRole = 'senior_curator';
}

window.SYSTEM_ROLES = SYSTEM_ROLES;
window.db = null;

/**
 * Ініціалізація глобального клієнта window.db через CDN @supabase/supabase-js@2
 */
function initSupabaseClient() {
  try {
    const isPlaceholderUrl =
      !SUPABASE_URL || SUPABASE_URL.includes('YOUR_PROJECT_ID');

    if (window.supabase && typeof window.supabase.createClient === 'function' && !isPlaceholderUrl) {
      window.db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    } else {
      window.db = null;
    }
  } catch (err) {
    console.error('[Supabase] Помилка ініціалізації клієнта:', err);
    window.db = null;
  }
  return window.db;
}

/**
 * Оновлення візуального індикатора «Зворотній зв'язок» у правому верхньому куті хедера
 * @param {'online'|'offline'|'checking'} status
 * @param {string} [tooltipText]
 */
function updateConnectionIndicator(status, tooltipText) {
  const dot = document.getElementById('db-status-dot');
  const label = document.getElementById('db-status-text');
  const wrapper = document.getElementById('db-status-indicator');
  if (!dot || !wrapper) return;

  if (status === 'online') {
    dot.style.backgroundColor = '#00A65A';
    dot.style.boxShadow = '0 0 0 3px rgba(0, 166, 90, 0.25)';
    dot.classList.add('status-dot-pulse');
    if (label) label.textContent = "Зворотній зв'язок";
    wrapper.title = tooltipText || "З'єднання із Supabase встановлено";
  } else if (status === 'offline') {
    dot.style.backgroundColor = '#DD4B39';
    dot.style.boxShadow = '0 0 0 3px rgba(221, 75, 57, 0.25)';
    dot.classList.remove('status-dot-pulse');
    if (label) label.textContent = "Офлайн / Немає БД";
    wrapper.title = tooltipText || 'Немає підключення до Supabase (перевірте SUPABASE_URL)';
  } else {
    dot.style.backgroundColor = '#F39C12';
    dot.style.boxShadow = 'none';
    dot.classList.remove('status-dot-pulse');
    if (label) label.textContent = "Перевірка зв'язку...";
    wrapper.title = 'Перевірка підключення до бази даних...';
  }
}

/**
 * Перевірка підключення до Supabase легким запитом до таблиці disciplines (або curators)
 * @returns {Promise<boolean>}
 */
async function checkSupabaseConnection() {
  updateConnectionIndicator('checking');

  if (!window.db) {
    initSupabaseClient();
  }

  // Якщо URL ще не підставлено — коректно позначаємо червоним без падіння SPA
  if (!window.db || SUPABASE_URL.includes('YOUR_PROJECT_ID')) {
    updateConnectionIndicator(
      'offline',
      'Вкажіть реальний SUPABASE_URL у файлі js/supabase-client.js'
    );
    return false;
  }

  try {
    // Легкий запит до таблиці disciplines
    let { error } = await window.db.from('disciplines').select('id').limit(1);

    // Резервна перевірка таблиці curators, якщо disciplines ще не створена
    if (error) {
      const fallback = await window.db.from('curators').select('id').limit(1);
      error = fallback.error;
    }

    if (error) {
      console.warn('[Supabase] Помилка тестового запиту:', error.message);
      updateConnectionIndicator('offline', `Помилка БД: ${error.message}`);
      return false;
    }

    updateConnectionIndicator('online', 'Supabase PostgreSQL підключено успішно');
    return true;
  } catch (err) {
    console.error('[Supabase] Мережева помилка:', err);
    updateConnectionIndicator('offline', `Мережева помилка: ${err.message || err}`);
    return false;
  }
}

/**
 * Перемикання активної ролі користувача в інтерфейсі (RBAC-контекст)
 * @param {string} roleCode
 */
function setCurrentRole(roleCode) {
  if (!SYSTEM_ROLES[roleCode]) return;
  window.currentRole = roleCode;
  localStorage.setItem('dteu_ias_role', roleCode);

  const role = SYSTEM_ROLES[roleCode];
  const userEl = document.getElementById('header-user-name');
  const roleEl = document.getElementById('header-user-role');
  const roleSelect = document.getElementById('header-role-select');

  if (userEl) userEl.textContent = role.userName;
  if (roleEl) roleEl.textContent = role.shortLabel;
  if (roleSelect && roleSelect.value !== roleCode) roleSelect.value = roleCode;

  if (window.UXCore && typeof window.UXCore.showToast === 'function') {
    window.UXCore.showToast(
      'info',
      'Роль змінено',
      `Активовано профіль: ${role.label}`
    );
  }

  // Повідомляємо активні модулі про зміну ролі
  window.dispatchEvent(new CustomEvent('dteu:role-changed', { detail: role }));
}

// Експортуємо глобальні методи
window.initSupabaseClient = initSupabaseClient;
window.checkSupabaseConnection = checkSupabaseConnection;
window.setCurrentRole = setCurrentRole;

// Автоматична ініціалізація при завантаженні DOM
document.addEventListener('DOMContentLoaded', () => {
  initSupabaseClient();
  checkSupabaseConnection();
  setCurrentRole(window.currentRole);
});
